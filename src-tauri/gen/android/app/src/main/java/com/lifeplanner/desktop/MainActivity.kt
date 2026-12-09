package com.lifeplanner.desktop

import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

// Life draws edge to edge, then keeps its content clear of the status bar, the camera cut-out
// (Samsung punch-hole) and the keyboard. The bottom navigation bar (Home / Back, or the gesture
// pill) is hidden and slides in again with a swipe from the screen edge, like most full-screen apps.
class MainActivity : TauriActivity() {
  private fun content(): View = findViewById(android.R.id.content)

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    ViewCompat.setOnApplyWindowInsetsListener(content()) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }
    hideNavigationBar()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideNavigationBar()
  }

  private fun hideNavigationBar() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.navigationBars())
  }

  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(Bars(), "LifeNative")
  }

  // The page tells the phone which colour its top bar is, so the status bar blends in and its
  // clock and icons stay readable in every paper and in dark mode.
  private inner class Bars {
    @JavascriptInterface
    fun setBars(color: String, dark: Boolean) {
      runOnUiThread {
        val parsed = try { Color.parseColor(color) } catch (e: IllegalArgumentException) { return@runOnUiThread }
        window.decorView.setBackgroundColor(parsed)
        content().setBackgroundColor(parsed)
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = !dark
      }
    }
  }
}
