package expo.modules.aysausage

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

// Notices which app is on screen and sends the user to Aysa's block screen when a Strict app
// is over its limit, at bedtime, or during focus time. Re-checks every 30 s while an app stays open.
class AysaBlockerService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private var current: String? = null
  private val recheck = object : Runnable {
    override fun run() {
      current?.let { check(it) }
      handler.postDelayed(this, 30_000)
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    handler.removeCallbacks(recheck)
    handler.postDelayed(recheck, 30_000)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString() ?: return
    if (pkg == packageName || pkg == "com.android.systemui" || pkg == keyboardPackage()) return
    current = pkg
    check(pkg)
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  private fun keyboardPackage(): String? {
    val ime = Settings.Secure.getString(contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD) ?: return null
    return ime.substringBefore('/')
  }

  private fun check(pkg: String) {
    val reason = try {
      BlockerRules.reason(this, pkg)
    } catch (e: Exception) {
      null
    } ?: return
    current = null
    performGlobalAction(GLOBAL_ACTION_HOME)
    val intent = Intent(this, AysaBlockActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NO_ANIMATION)
      .putExtra("pkg", pkg)
      .putExtra("reason", reason)
    try {
      startActivity(intent)
    } catch (e: Exception) {
      // Some phones stop background screens; going home still blocks the app.
    }
  }
}
