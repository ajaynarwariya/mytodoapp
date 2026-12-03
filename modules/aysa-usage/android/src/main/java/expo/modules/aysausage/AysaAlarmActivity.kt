package expo.modules.aysausage

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.lang.ref.WeakReference
import java.text.DateFormat
import java.util.Date

// Full-screen alarm, like an incoming call: big icon, what it is for, a big "Open Aysa", and small Snooze / Dismiss.
class AysaAlarmActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())

  private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  private fun label(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
    text = s
    setTextColor(color)
    textSize = size
    gravity = Gravity.CENTER
    if (bold) setTypeface(typeface, Typeface.BOLD)
    setPadding(0, dp(4), 0, dp(4))
  }

  private fun button(text: String, filled: Boolean, onClick: () -> Unit) = Button(this).apply {
    this.text = text
    isAllCaps = false
    textSize = 18f
    setTypeface(typeface, Typeface.BOLD)
    setTextColor(if (filled) Color.parseColor("#0D0B33") else Color.parseColor("#ECEBFF"))
    background = GradientDrawable().apply {
      cornerRadius = dp(32).toFloat()
      if (filled) setColor(Color.parseColor("#8F84FF")) else setStroke(dp(2), Color.parseColor("#3A3B66"))
    }
    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(64)).apply { topMargin = dp(14) }
    setOnClickListener { onClick() }
  }

  /** A small text button with a comfortable tap area (at least 48dp tall). */
  private fun small(text: String, color: Int, onClick: () -> Unit) = TextView(this).apply {
    this.text = text
    setTextColor(color)
    textSize = 15f
    gravity = Gravity.CENTER
    minHeight = dp(48)
    setPadding(dp(18), dp(12), dp(18), dp(12))
    contentDescription = text
    isClickable = true
    setOnClickListener { onClick() }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    // Show over the lock screen and switch the screen on.
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    // "Open Aysa" tapped on the notification: stop ringing and go straight to the app.
    if (intent.getBooleanExtra("open", false)) {
      openApp(intent.getStringExtra("kind") ?: "water")
      return
    }
    AysaAlarms.screen = WeakReference<Activity>(this)

    val kind = intent.getStringExtra("kind") ?: "water"
    val title = intent.getStringExtra("title") ?: "Aysa"
    val body = intent.getStringExtra("body") ?: ""
    val ink = Color.parseColor("#ECEBFF")
    val muted = Color.parseColor("#A3A5C8")

    val icon = TextView(this).apply {
      text = when (kind) { "med" -> "💊"; "task" -> "📋"; else -> "💧" }
      textSize = 64f
      gravity = Gravity.CENTER
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.parseColor("#24225A"))
      }
      layoutParams = LinearLayout.LayoutParams(dp(150), dp(150)).apply { gravity = Gravity.CENTER_HORIZONTAL; bottomMargin = dp(24) }
    }

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(28), dp(48), dp(28), dp(40))
      setBackgroundColor(Color.parseColor("#0D0E1F"))
      addView(label(DateFormat.getTimeInstance(DateFormat.SHORT).format(Date()), 18f, muted))
      addView(label("Aysa", 15f, Color.parseColor("#8F84FF"), true))
      addView(icon)
      addView(label(title, 28f, ink, true))
      addView(label(body, 17f, muted))
      addView(LinearLayout(context).apply { layoutParams = LinearLayout.LayoutParams(1, dp(32)) })
      addView(button("Open Aysa", true) { openApp(kind) })
      // Snooze and Dismiss are small, quiet choices side by side; "Open Aysa" is the main one.
      addView(LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) }
        addView(small("Snooze 10 min", muted) { AysaAlarms.handle(this@AysaAlarmActivity, AysaAlarms.ACTION_SNOOZE, intent); finish() })
        addView(TextView(context).apply { text = "·"; setTextColor(muted); textSize = 15f })
        addView(small("Dismiss", muted) { AysaAlarms.handle(this@AysaAlarmActivity, AysaAlarms.ACTION_DISMISS, intent); finish() })
      })
    }
    setContentView(root)
    // Stop after 90 seconds, like the notification.
    handler.postDelayed({ if (!isFinishing) finish() }, 90_000)
  }

  // The alarm screen is single-instance: "Open Aysa" on the notification arrives here while it is showing.
  override fun onNewIntent(next: Intent) {
    super.onNewIntent(next)
    if (next.getBooleanExtra("open", false)) {
      setIntent(next)
      openApp(next.getStringExtra("kind") ?: "water")
    }
  }

  /** Stops the ringing and opens Aysa on Water or Medicine, where the glass or dose is logged. */
  private fun openApp(kind: String) {
    AysaAlarms.handle(this, AysaAlarms.ACTION_OPEN, intent)
    // On a locked phone, ask for the PIN or fingerprint first; the app opens once unlocked.
    if (Build.VERSION.SDK_INT >= 26) {
      getSystemService(android.app.KeyguardManager::class.java)?.requestDismissKeyguard(this, null)
    }
    try {
      startActivity(AysaAlarms.openAppIntent(this, kind))
    } catch (e: Exception) {
      packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
    }
    finish()
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    if (AysaAlarms.screen?.get() === this) AysaAlarms.screen = null
    super.onDestroy()
  }
}
