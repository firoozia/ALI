package com.zinax.stock.data

import android.content.Context
import com.zinax.stock.core.LabelId
import com.zinax.stock.label.Tspl
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/** App settings. [changes] ticks on every write so screens can refresh. */
class Prefs(private val context: Context) {
    private val sp = context.getSharedPreferences("zinax", Context.MODE_PRIVATE)
    private val _changes = MutableStateFlow(0)
    val changes: StateFlow<Int> = _changes

    private fun edit(block: android.content.SharedPreferences.Editor.() -> Unit) {
        sp.edit().apply(block).apply()
        _changes.value++
    }

    var deviceCode: String
        get() = sp.getString("deviceCode", "A") ?: "A"
        set(v) = edit { putString("deviceCode", LabelId.cleanDeviceCode(v)) }

    /** Person using this phone; recorded on every receive, ship-out, move and delete. */
    var userName: String
        get() = sp.getString("userName", "") ?: ""
        set(v) = edit { putString("userName", v.trim()) }

    /** The user who last signed in here; the lock screen offers them first. */
    var lastUserId: String
        get() = sp.getString("lastUserId", "") ?: ""
        set(v) = edit { putString("lastUserId", v) }

    /** Whether that user is an admin, so this phone shows approval notifications while the app is closed. */
    var phoneUserIsAdmin: Boolean
        get() = sp.getBoolean("phoneUserIsAdmin", false)
        set(v) = edit { putBoolean("phoneUserIsAdmin", v) }

    /** Lock after this many minutes without a touch; 0 never locks for being idle. */
    var lockMinutes: Int
        get() = sp.getInt("lockMinutes", 10)
        set(v) = edit { putInt("lockMinutes", v.coerceIn(0, 240)) }

    /** Change number from the sheet at the last sync; a different number on a quick check means a sync is due. */
    var lastRev: String
        get() = sp.getString("lastRev", "") ?: ""
        set(v) = edit { putString("lastRev", v) }

    /** The place last chosen in Move by scan. */
    /** The stock count in progress, kept so a locked or closed app does not lose it. */
    var countLocation: String
        get() = sp.getString("countLocation", "") ?: ""
        set(v) = edit { putString("countLocation", v) }

    var countScanned: List<String>
        get() = (sp.getString("countScanned", "") ?: "").split(",").filter { it.isNotBlank() }
        set(v) = edit { putString("countScanned", v.joinToString(",")) }

    var countStarted: Long
        get() = sp.getLong("countStarted", 0L)
        set(v) = edit { putLong("countStarted", v) }

    var moveTarget: String
        get() = sp.getString("moveTarget", "") ?: ""
        set(v) = edit { putString("moveTarget", v) }

    /** Lock whenever the app leaves the screen. */
    var lockOnLeave: Boolean
        get() = sp.getBoolean("lockOnLeave", true)
        set(v) = edit { putBoolean("lockOnLeave", v) }

    /** The user who may unlock this phone with a fingerprint or face; empty when off. */
    var biometricUserId: String
        get() = sp.getString("biometricUserId", "") ?: ""
        set(v) = edit { putString("biometricUserId", v) }

    /** Look of the app on this phone: "teal" (Theme 1) or "emerald" (Theme 2). */
    /** "en", "fa" or "ar": the language of the menus and messages. Numbers, codes and labels stay as they are. */
    /** True while a non-English language has not yet run safely; if the app dies meanwhile, the next start uses English. */
    var languagePending: Boolean
        get() = sp.getBoolean("languagePending", false)
        set(v) = edit { putBoolean("languagePending", v) }

    var language: String
        get() = sp.getString("language", "en") ?: "en"
        set(v) = edit { putString("language", v) }

    var appTheme: String
        get() = sp.getString("appTheme", "teal") ?: "teal"
        set(v) = edit { putString("appTheme", v) }

    /** The product catalog was filled once from the labels on this phone. */
    var catalogSeeded: Boolean
        get() = sp.getBoolean("catalogSeeded", false)
        set(v) = edit { putBoolean("catalogSeeded", v) }

    var askedNotifications: Boolean
        get() = sp.getBoolean("askedNotifications", false)
        set(v) = edit { putBoolean("askedNotifications", v) }

    var printerAddress: String?
        get() = sp.getString("printerAddress", null)
        set(v) = edit { putString("printerAddress", v) }

    var printerName: String?
        get() = sp.getString("printerName", null)
        set(v) = edit { putString("printerName", v) }

    var direction: Int
        get() = sp.getInt("direction", 1)
        set(v) = edit { putInt("direction", v) }

    var invert: Boolean
        get() = sp.getBoolean("invert", false)
        set(v) = edit { putBoolean("invert", v) }

    var gapMm: Float
        get() = sp.getFloat("gapMm", 2f)
        set(v) = edit { putFloat("gapMm", v) }

    var density: Int
        get() = sp.getInt("density", 8)
        set(v) = edit { putInt("density", v) }

    /** Print speed in inches per second; slower prints darker and cleaner. */
    var speed: Int
        get() = sp.getInt("speed", 4)
        set(v) = edit { putInt("speed", v.coerceIn(Tspl.MIN_SPEED, Tspl.MAX_SPEED)) }

    /** Label size on the printer's roll, in millimetres. */
    var labelWidthMm: Int
        get() = sp.getInt("labelWidthMm", 58)
        set(v) = edit { putInt("labelWidthMm", v.coerceIn(Tspl.MIN_MM, Tspl.MAX_WIDTH_MM)) }

    var labelHeightMm: Int
        get() = sp.getInt("labelHeightMm", 39)
        set(v) = edit { putInt("labelHeightMm", v.coerceIn(Tspl.MIN_MM, Tspl.MAX_HEIGHT_MM)) }

    /** On roll and OPEN labels of [rollScaleGroups] the QR prints at this percentage, centred (100 = full size). */
    var rollScale: Int
        get() = sp.getInt("rollScale", 100)
        set(v) = edit { putInt("rollScale", v.coerceIn(Tspl.MIN_SCALE, 100)) }

    /** Group IDs whose roll labels are printed at [rollScale]. PVC film by default: its rolls have a 22 mm edge. */
    var rollScaleGroups: Set<String>
        get() = sp.getStringSet("rollScaleGroups", setOf("PVC"))?.toSet() ?: setOf("PVC")
        set(v) = edit { putStringSet("rollScaleGroups", v) }

    val tspl: Tspl.Setup
        get() = Tspl.Setup(
            widthMm = labelWidthMm, heightMm = labelHeightMm,
            gapMm = gapMm.toDouble(), direction = direction, density = density, speed = speed, invert = invert,
            rollScale = rollScale, rollScaleGroups = rollScaleGroups,
        )

    var webAppUrl: String
        get() = sp.getString("webAppUrl", "") ?: ""
        set(v) = edit { putString("webAppUrl", v.trim()) }

    var token: String
        get() = sp.getString("token", "") ?: ""
        set(v) = edit { putString("token", v.trim()) }

    var sheetUrl: String
        get() = sp.getString("sheetUrl", "") ?: ""
        set(v) = edit { putString("sheetUrl", v.trim()) }

    /** Server time of the last successful sync; rows changed after it are pulled next time. */
    /** When the sheet's nightly backup last ran, as told by the script; 0 when it never did or the script is older. */
    /** Products already reported as low, so each is told once until it is restocked. */
    var lowNotified: Set<String>
        get() = sp.getStringSet("lowNotified", emptySet())?.toSet() ?: emptySet()
        set(v) = edit { putStringSet("lowNotified", v) }

    /** The newest release seen on GitHub, and when it was looked for. */
    var updateCheckedAt: Long
        get() = sp.getLong("updateCheckedAt", 0)
        set(v) = edit { putLong("updateCheckedAt", v) }
    var updateCode: Long
        get() = sp.getLong("updateCode", 0)
        set(v) = edit { putLong("updateCode", v) }
    var updateName: String
        get() = sp.getString("updateName", "") ?: ""
        set(v) = edit { putString("updateName", v) }
    var updateUrl: String
        get() = sp.getString("updateUrl", "") ?: ""
        set(v) = edit { putString("updateUrl", v) }

    /**
     * Names this phone to the sheet, so two phones using one letter are noticed. Made from Android's ID of the phone
     * for this app: the same after reinstalling, different on a phone the settings were copied to.
     */
    val phoneId: String by lazy {
        val raw = android.provider.Settings.Secure.getString(context.contentResolver, android.provider.Settings.Secure.ANDROID_ID).orEmpty()
        if (raw.isEmpty()) "" else "p" + java.security.MessageDigest.getInstance("SHA-256").digest("zinax|$raw".toByteArray())
            .take(6).joinToString("") { "%02x".format(it) }
    }

    /** Installed app version, set at start; sent with each sync so the sheet shows what each phone runs. */
    var appVersion: String = ""

    /** Every phone's last sync as the sheet saw it: JSON array of {device, user, appVersion, at}. */
    var devicesJson: String
        get() = sp.getString("devicesJson", "[]") ?: "[]"
        set(v) = edit { putString("devicesJson", v) }

    var lastBackup: Long
        get() = sp.getLong("lastBackup", 0)
        set(v) = edit { putLong("lastBackup", v) }

    var lastServerSync: Long
        get() = sp.getLong("lastServerSync", 0)
        set(v) = edit { putLong("lastServerSync", v) }

    /** False until this phone has pulled the full movement history once (ship-outs from other phones). */
    var movementsBackfilled: Boolean
        get() = sp.getBoolean("movementsBackfilled", false)
        set(v) = edit { putBoolean("movementsBackfilled", v) }

    var lastSyncMessage: String
        get() = sp.getString("lastSyncMessage", "Not synced yet") ?: ""
        set(v) = edit { putString("lastSyncMessage", v) }

    var reportEnabled: Boolean
        get() = sp.getBoolean("reportEnabled", false)
        set(v) = edit { putBoolean("reportEnabled", v) }

    var reportHour: Int
        get() = sp.getInt("reportHour", 17)
        set(v) = edit { putInt("reportHour", v.coerceIn(0, 23)) }

    /** Send the stock report as an Excel file instead of a text message. */
    var reportAsExcel: Boolean
        get() = sp.getBoolean("reportAsExcel", true)
        set(v) = edit { putBoolean("reportAsExcel", v) }

    var reportMinute: Int
        get() = sp.getInt("reportMinute", 0)
        set(v) = edit { putInt("reportMinute", v.coerceIn(0, 59)) }

    /** Places goods are kept, in the order shown on the location buttons. */
    var locations: List<String>
        get() = sp.getString("locations", null)?.split("\n")?.filter { it.isNotBlank() }
            ?: listOf("Warehouse 1", "Warehouse 2", "Showroom")
        set(v) = edit { putString("locations", v.map { it.trim() }.filter { it.isNotBlank() }.distinct().joinToString("\n")) }

    /** Location given to labels printed on Receive and Print by hand; empty means none. */
    var currentLocation: String
        get() = sp.getString("currentLocation", "") ?: ""
        set(v) = edit { putString("currentLocation", v.trim()) }

    /** A cut leaving less than this many metres asks what to do with the end. */
    var shortEndMetres: Float
        get() = sp.getFloat("shortEndMetres", 3f)
        set(v) = edit { putFloat("shortEndMetres", v.coerceAtLeast(0f)) }

    /** Cut lengths typed in centimetres instead of metres. */
    var cutInCm: Boolean
        get() = sp.getBoolean("cutInCm", false)
        set(v) = edit { putBoolean("cutInCm", v) }

    /** Print the customer label by itself right after a cut. On by default. */
    var autoPrintCut: Boolean
        get() = sp.getBoolean("autoPrintCut", true)
        set(v) = edit { putBoolean("autoPrintCut", v) }

    /** Print the customer label by itself right after a ship out with a customer. Off by default. */
    var autoPrintShip: Boolean
        get() = sp.getBoolean("autoPrintShip", false)
        set(v) = edit { putBoolean("autoPrintShip", v) }

    /** Print a DAMAGED label by itself right after damage is reported on this phone. On by default. */
    var autoPrintDamage: Boolean
        get() = sp.getBoolean("autoPrintDamage", true)
        set(v) = edit { putBoolean("autoPrintDamage", v) }

    /** Print the OPEN label of the new roll when a cut or part ship-out is undone. On by default. */
    /** After a roll is split at a joint, print the OPEN labels of both rolls at once. */
    var autoPrintSplit: Boolean
        get() = sp.getBoolean("autoPrintSplit", true)
        set(v) = edit { putBoolean("autoPrintSplit", v) }

    var autoPrintUndoRoll: Boolean
        get() = sp.getBoolean("autoPrintUndoRoll", true)
        set(v) = edit { putBoolean("autoPrintUndoRoll", v) }

    val syncConfigured: Boolean get() = webAppUrl.startsWith("https://") && token.isNotBlank()
}
