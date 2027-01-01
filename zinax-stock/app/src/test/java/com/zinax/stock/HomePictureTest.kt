package com.zinax.stock

import android.app.Application
import android.content.ComponentName
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.navigation.compose.rememberNavController
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.zinax.stock.core.Category
import com.zinax.stock.data.AppDatabase
import com.zinax.stock.data.AppUser
import com.zinax.stock.data.Prefs
import com.zinax.stock.data.Repository
import com.zinax.stock.data.Roles
import com.zinax.stock.sync.SheetsSync
import com.zinax.stock.ui.HomeScreen
import com.zinax.stock.ui.theme.AppTheme
import com.zinax.stock.ui.theme.ZinaxTheme
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.concurrent.TimeUnit

/** Draws the home page to build/screens, so a change to it can be looked at without a phone. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class HomePictureTest {
    @Test @Config(qualifiers = "w360dp-h736dp-xhdpi") fun emerald() = draw("home-emerald", AppTheme.EMERALD)
    @Test @Config(qualifiers = "w360dp-h736dp-xhdpi") fun teal() = draw("home-teal", AppTheme.TEAL)
    @Test @Config(qualifiers = "w360dp-h560dp-xhdpi") fun small_phone_scrolled() = draw("home-small-scrolled", AppTheme.EMERALD, scroll = 60)

    private fun draw(name: String, theme: AppTheme, scroll: Int = 0) {
        val app = ApplicationProvider.getApplicationContext<Application>()
        Graph.app = app
        Graph.prefs = Prefs(app).apply {
            appTheme = theme.id
            printerName = "XP-420B"
            lastServerSync = System.currentTimeMillis()
            // Just looked: the picture needs no network.
            updateCheckedAt = System.currentTimeMillis()
        }
        Graph.db = Room.inMemoryDatabaseBuilder(app, AppDatabase::class.java).allowMainThreadQueries().build()
        Graph.repo = Repository(Graph.db, Graph.prefs) {}
        Graph.sync = SheetsSync(Graph.db, Graph.prefs)
        Graph.session = Session(Graph.prefs, Graph.db.dao())
        Graph.session.login(AppUser(id = "u", name = "ADMIN", role = Roles.ADMIN, pinHash = "", salt = "", updatedAt = 1))
        runBlocking {
            val made = Graph.repo.createManual(Category.builtIns.first(), "101", "0.30*1400", 120.0, "m", 3, null, null, "A")
            Graph.db.dao().cleanItems(made.map { it.id }, Long.MAX_VALUE)
        }
        shadowOf(app.packageManager).addActivityIfNotPresent(ComponentName(app, ComponentActivity::class.java))
        val activity = Robolectric.buildActivity(ComponentActivity::class.java).setup()
        activity.get().setContent { ZinaxTheme { HomeScreen(rememberNavController()) } }
        settle()
        val view = activity.get().window.decorView
        if (scroll > 0) swipeUp(view, scroll * view.resources.displayMetrics.density)
        val picture = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        view.draw(Canvas(picture))
        val file = File("build/screens/$name.png").apply { parentFile!!.mkdirs() }
        file.outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
        assertTrue(file.length() > 10_000)
        activity.pause().stop().destroy()
        Graph.db.close()
    }

    /** The lists come from the database on other threads. */
    private fun settle() = repeat(20) {
        Thread.sleep(25)
        shadowOf(Looper.getMainLooper()).idleFor(50, TimeUnit.MILLISECONDS)
    }

    private fun swipeUp(view: View, by: Float) {
        val down = SystemClock.uptimeMillis()
        val x = view.width / 2f
        val y = view.height * 0.75f
        fun send(action: Int, toY: Float) {
            MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, toY, 0).let { view.dispatchTouchEvent(it); it.recycle() }
            shadowOf(Looper.getMainLooper()).idleFor(200, TimeUnit.MILLISECONDS)
        }
        send(MotionEvent.ACTION_DOWN, y)
        for (k in 1..8) send(MotionEvent.ACTION_MOVE, y - by * k / 8)
        send(MotionEvent.ACTION_UP, y - by)
        settle()
    }
}
