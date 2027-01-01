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
import androidx.compose.runtime.Composable
import androidx.navigation.compose.rememberNavController
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.zinax.stock.core.Category
import com.zinax.stock.data.AppDatabase
import com.zinax.stock.data.AppUser
import com.zinax.stock.data.Item
import com.zinax.stock.data.Prefs
import com.zinax.stock.data.Repository
import com.zinax.stock.data.Roles
import com.zinax.stock.sync.SheetsSync
import com.zinax.stock.ui.HomeScreen
import com.zinax.stock.ui.StockScreen
import com.zinax.stock.ui.theme.AppTheme
import com.zinax.stock.ui.theme.ZinaxTheme
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.concurrent.TimeUnit

/** Draws the home page and the Stock page to build/screens, so a change to them can be looked at without a phone. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class HomePictureTest {
    /** One test for all: Compose stops redrawing in the second test of a process. */
    @Test fun pictures() {
        draw("home-emerald", AppTheme.EMERALD, "w380dp-h745dp-xhdpi")
        draw("home-teal", AppTheme.TEAL, "w360dp-h736dp-xhdpi")
        draw("home-small", AppTheme.EMERALD, "w360dp-h560dp-xhdpi")
        draw("home-small-scrolled", AppTheme.EMERALD, "w360dp-h560dp-xhdpi", scroll = 70)
        draw("stock-tools", AppTheme.EMERALD, "w380dp-h745dp-xhdpi", stock = ::tools) { StockScreen({}, {}, {}, {}, {}) }
        Category.update(emptyList())
    }

    /** Saw blades and router bits, told apart only by their size, and a film to compare with. */
    private suspend fun tools(): List<Item> {
        Category.update(listOf(Category.Row("G_TOOLS", "Tools", "pcs", "piece", 8, false)))
        val tools = Category.fromName("G_TOOLS")
        return Graph.repo.createManual(tools, "SAW BLADE", "120*3.0/4.0*20*24DT", 1.0, "pcs", 3, null, null, "Showroom") +
            Graph.repo.createManual(tools, "SAW BLADE", "300*3.2 96 BT MDF", 1.0, "pcs", 2, null, null, "Warehouse 1") +
            Graph.repo.createManual(tools, "ROUTER BIT", "1/2 6*20H*3T", 1.0, "pcs", 4, null, null, "Showroom") +
            film()
    }

    private suspend fun film(): List<Item> =
        Graph.repo.createManual(Category.PVC, "101", "0.30*1400", 120.0, "m", 3, null, null, "A")

    private fun draw(
        name: String, theme: AppTheme, screen: String, scroll: Int = 0,
        stock: suspend () -> List<Item> = ::film,
        page: @Composable () -> Unit = { HomeScreen(rememberNavController()) },
    ) {
        RuntimeEnvironment.setQualifiers(screen)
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
            val made = stock()
            Graph.db.dao().cleanItems(made.map { it.id }, Long.MAX_VALUE)
        }
        shadowOf(app.packageManager).addActivityIfNotPresent(ComponentName(app, ComponentActivity::class.java))
        val activity = Robolectric.buildActivity(ComponentActivity::class.java).setup()
        activity.get().setContent { ZinaxTheme { page() } }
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
