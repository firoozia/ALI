package com.zinax.stock.ui

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.SystemClock
import android.provider.Settings
import android.view.HapticFeedbackConstants
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.google.zxing.BarcodeFormat
import com.journeyapps.barcodescanner.BarcodeCallback
import com.journeyapps.barcodescanner.BarcodeResult
import com.journeyapps.barcodescanner.BarcodeView
import com.journeyapps.barcodescanner.CameraPreview
import com.journeyapps.barcodescanner.DefaultDecoderFactory
import com.journeyapps.barcodescanner.camera.CameraSettings
import com.zinax.stock.Graph
import com.zinax.stock.R
import com.zinax.stock.core.ScanGate
import com.zinax.stock.ui.theme.LocalStatus
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class ScanKind { GOOD, REPEAT, BAD }

/** What one scan did, shown in green, amber or red under the camera. */
class ScanFeedback(
    val kind: ScanKind, val title: String, val text: String,
    /** False for a code that is no label of ours, which is on no list. */
    val listed: Boolean = true,
)

/** A barcode of something else, e.g. the maker's code on a carton: told, but not put on any list. */
fun notOurLabel(raw: String) = ScanFeedback(ScanKind.BAD, raw.trim().take(40), "Not a Zinax label", listed = false)

/**
 * The whole screen as a camera that stays open: label after label is read and handed to [onCode], with a sound, a
 * touch and a colour for each result. [counted] is the running total. Back, the arrow or Done closes it.
 */
@Composable
fun ContinuousScan(title: String, counted: String, onCode: suspend (String) -> ScanFeedback, onClose: () -> Unit) {
    val root = LocalView.current
    val context = root.context
    val activity = context as? Activity
    val scope = rememberCoroutineScope()
    val status = LocalStatus.current
    val owner = LocalLifecycleOwner.current
    val user by Graph.session.user.collectAsStateWithLifecycle()
    val handle by rememberUpdatedState(onCode)
    val gate = remember { ScanGate() }
    val torch = remember { mutableStateOf(false) }
    val hasTorch = remember { context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_FLASH) }
    var problem by remember { mutableStateOf<String?>(null) }
    var last by remember { mutableStateOf<ScanFeedback?>(null) }
    var flash by remember { mutableStateOf(false) }

    fun mayUseCamera() = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    var allowed by remember { mutableStateOf(mayUseCamera()) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { allowed = it }
    LaunchedEffect(Unit) { if (!allowed) ask.launch(Manifest.permission.CAMERA) }

    BackHandler(onBack = onClose)

    // Turning the phone would start the page again and lose the list, so it stays as it is while scanning.
    val dark = isSystemInDarkTheme()
    DisposableEffect(Unit) {
        val before = activity?.requestedOrientation ?: ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LOCKED
        val bars = activity?.window?.let { WindowCompat.getInsetsController(it, root) }
        bars?.isAppearanceLightStatusBars = false
        onDispose {
            activity?.requestedOrientation = before
            bars?.isAppearanceLightStatusBars = !dark
        }
    }

    val tone = remember { try { ToneGenerator(AudioManager.STREAM_MUSIC, 90) } catch (_: RuntimeException) { null } }
    DisposableEffect(Unit) { onDispose { tone?.release() } }

    fun taken(code: String) {
        // Nothing is scanned in someone's name while the app is locked.
        if (Graph.session.current == null || !gate.accept(code, SystemClock.elapsedRealtime())) return
        Graph.session.touch()
        scope.launch {
            val r = try {
                // Done may be tapped at this moment: the scan is still finished and listed.
                withContext(NonCancellable) { handle(code) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                ScanFeedback(ScanKind.BAD, code, e.message ?: "Could not save")
            }
            last = r
            when (r.kind) {
                ScanKind.GOOD -> tone?.startTone(ToneGenerator.TONE_PROP_BEEP, 120)
                ScanKind.REPEAT -> tone?.startTone(ToneGenerator.TONE_PROP_BEEP2, 200)
                ScanKind.BAD -> tone?.startTone(ToneGenerator.TONE_SUP_ERROR, 350)
            }
            root.performHapticFeedback(if (r.kind == ScanKind.GOOD) HapticFeedbackConstants.VIRTUAL_KEY else HapticFeedbackConstants.LONG_PRESS)
        }
    }
    LaunchedEffect(last) {
        if (last == null) return@LaunchedEffect
        flash = true
        delay(900)
        flash = false
    }

    val camera = remember {
        BarcodeView(context).apply {
            setUseTextureView(true)
            keepScreenOn = true
            decoderFactory = DefaultDecoderFactory(listOf(BarcodeFormat.QR_CODE, BarcodeFormat.CODE_128))
            // Labels come one after another at changing distances: focus all the time, not every few seconds.
            cameraSettings = CameraSettings().apply { focusMode = CameraSettings.FocusMode.CONTINUOUS }
            addStateListener(object : CameraPreview.StateListener {
                override fun previewSized() {}
                override fun previewStarted() { problem = null; if (torch.value) setTorch(true) }
                override fun previewStopped() {}
                override fun cameraError(error: Exception) { problem = error.message ?: error.javaClass.simpleName }
                override fun cameraClosed() {}
            })
            decodeContinuous(object : BarcodeCallback {
                override fun barcodeResult(result: BarcodeResult) { result.text?.let { taken(it) } }
            })
        }
    }
    // The camera runs only while this page is in front and someone is signed in.
    val run = allowed && user != null
    DisposableEffect(owner, run) {
        val watch = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && run) camera.resume()
            // Back from the phone's settings, where the camera may have been allowed.
            if (event == Lifecycle.Event.ON_RESUME && !run) { allowed = mayUseCamera() }
            if (event == Lifecycle.Event.ON_PAUSE) camera.pause()
        }
        owner.lifecycle.addObserver(watch)
        onDispose { owner.lifecycle.removeObserver(watch); camera.pause() }
    }

    val colour = when (last?.kind) {
        ScanKind.GOOD -> status.ok
        ScanKind.REPEAT -> status.warn
        ScanKind.BAD -> status.bad
        null -> Color.White
    }
    Column(Modifier.fillMaxSize().background(Color.Black)) {
        Row(
            Modifier.fillMaxWidth().statusBarsPadding().height(60.dp).padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onClose) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = UiLang.tr("Back"), tint = Color.White) }
            Text(
                title, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold,
                maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f).padding(horizontal = 8.dp),
            )
            if (hasTorch) Surface(
                onClick = { torch.value = !torch.value; camera.setTorch(torch.value) },
                color = if (torch.value) Color.White else Color.White.copy(alpha = 0.16f), shape = RoundedCornerShape(50),
                modifier = Modifier.padding(end = 8.dp).size(46.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        painterResource(R.drawable.lucide_flashlight), contentDescription = UiLang.tr("Light"),
                        tint = if (torch.value) Color.Black else Color.White, modifier = Modifier.size(24.dp),
                    )
                }
            }
        }

        Box(Modifier.weight(1f).fillMaxWidth().clipToBounds(), contentAlignment = Alignment.Center) {
            if (allowed) {
                AndroidView(factory = { camera }, modifier = Modifier.fillMaxSize())
                // The same square the scanner reads in.
                Canvas(Modifier.fillMaxSize()) {
                    val margin = minOf(size.width, size.height) * 0.1f
                    val w = size.width - 2 * margin
                    val h = minOf(size.height - 2 * margin, w)
                    drawRoundRect(
                        if (flash) colour else Color.White.copy(alpha = 0.85f),
                        topLeft = Offset((size.width - w) / 2, (size.height - h) / 2), size = Size(w, h),
                        cornerRadius = CornerRadius(18.dp.toPx()), style = Stroke((if (flash) 7.dp else 3.dp).toPx()),
                    )
                }
                problem?.let {
                    Text(
                        "Could not open the camera: $it", color = Color.White, style = MaterialTheme.typography.bodyLarge,
                        modifier = Modifier.padding(24.dp).background(Color.Black.copy(alpha = 0.7f)).padding(12.dp),
                    )
                }
            } else {
                Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(14.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Allow the camera so the app can scan labels.", color = Color.White, style = MaterialTheme.typography.bodyLarge)
                    // After two refusals Android no longer asks; the phone's settings are the only way then.
                    Button(onClick = {
                        if (activity != null && !activity.shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) {
                            Graph.session.leaving()
                            activity.startActivity(
                                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.packageName, null)),
                            )
                        } else ask.launch(Manifest.permission.CAMERA)
                    }) { Text("Allow camera") }
                }
            }
        }

        // A fixed height, so the camera above keeps its size from scan to scan.
        val grow = LocalDensity.current.fontScale.coerceIn(1f, 1.5f)
        Column(
            Modifier.fillMaxWidth().navigationBarsPadding().height(206.dp * grow).padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(counted, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            val r = last
            Surface(
                color = when (r?.kind) {
                    ScanKind.GOOD -> status.okSoft
                    ScanKind.REPEAT -> status.warnSoft
                    ScanKind.BAD -> status.badSoft
                    null -> Color.White.copy(alpha = 0.12f)
                },
                shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth().weight(1f),
            ) {
                Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.Center) {
                    if (r == null) {
                        Text("Point at one label after another", color = Color.White, style = MaterialTheme.typography.bodyLarge)
                    } else {
                        Text(r.title, color = colour, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(r.text, color = colour, style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            Button(onClick = onClose, modifier = Modifier.fillMaxWidth().height(50.dp)) { Text("Done") }
        }
    }
}
