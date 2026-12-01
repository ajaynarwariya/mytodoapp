package expo.modules.aysausage

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.CountDownTimer
import android.util.TypedValue
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

// Aysa's full-screen block screen. Only "Go home", the emergency unlock and a call button.
class AysaBlockActivity : Activity() {
  private var timer: CountDownTimer? = null

  private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
    text = s
    setTextColor(color)
    textSize = size
    gravity = Gravity.CENTER
    if (bold) setTypeface(typeface, Typeface.BOLD)
    setPadding(0, dp(6), 0, dp(6))
  }

  private fun button(label: String, filled: Boolean) = Button(this).apply {
    text = label
    isAllCaps = false
    textSize = 16f
    setTextColor(if (filled) Color.parseColor("#062A24") else Color.parseColor("#E7EEEC"))
    background = GradientDrawable().apply {
      cornerRadius = dp(12).toFloat()
      if (filled) setColor(Color.parseColor("#4FC7B0")) else setStroke(dp(1), Color.parseColor("#2A3532"))
    }
    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(52)).apply { topMargin = dp(12) }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val pkg = intent.getStringExtra("pkg") ?: ""
    val reason = intent.getStringExtra("reason") ?: "limit"
    val label = try {
      packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
    } catch (e: Exception) {
      "This app"
    }
    val rules = BlockerRules.rules(this)
    val wait = rules?.optInt("unlockWait", 60) ?: 60
    val minutes = rules?.optInt("unlockMinutes", 5) ?: 5
    val perDay = rules?.optInt("unlocksPerDay", 3) ?: 3
    val contactName = rules?.optString("contactName", "") ?: ""
    val contactPhone = rules?.optString("contactPhone", "") ?: ""

    val ink = Color.parseColor("#E7EEEC")
    val muted = Color.parseColor("#9AAEA9")
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#0E1413"))
      setPadding(dp(28), dp(48), dp(28), dp(48))
    }
    val (title, body) = when (reason) {
      "bedtime" -> Pair("It’s bedtime", "$label is paused until morning. Put the phone down and rest. 🌙")
      "focus" -> Pair("Focus time", "$label is paused until your focus session ends. You’ve got this.")
      else -> Pair("$label limit reached", "You’ve used your time for today. Take a short walk, drink some water, or call a friend.")
    }
    root.addView(text("Aysa", 15f, Color.parseColor("#4FC7B0"), true))
    root.addView(text(title, 26f, ink, true))
    root.addView(text(body, 16f, muted))

    val home = button("Go home", true)
    home.setOnClickListener { goHome() }
    root.addView(home)

    val left = perDay - BlockerRules.unlocksUsed(this)
    val unlock = button(if (left > 0) "Emergency unlock ($left left today)" else "No emergency unlocks left today", false)
    unlock.isEnabled = left > 0
    var ready = false
    unlock.setOnClickListener {
      if (ready) {
        BlockerRules.grantUnlock(this, pkg, minutes)
        packageManager.getLaunchIntentForPackage(pkg)?.let { startActivity(it) }
        finish()
        return@setOnClickListener
      }
      unlock.isEnabled = false
      timer = object : CountDownTimer(wait * 1000L, 1000L) {
        override fun onTick(ms: Long) {
          unlock.text = "Do you really need it? Wait ${(ms / 1000) + 1} s"
        }
        override fun onFinish() {
          ready = true
          unlock.isEnabled = true
          unlock.text = "Open $label for $minutes minutes"
        }
      }.start()
    }
    root.addView(unlock)

    if (contactPhone.isNotBlank()) {
      val call = button("Call ${contactName.ifBlank { "my emergency contact" }}", false)
      call.setOnClickListener {
        try {
          startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$contactPhone")))
        } catch (e: Exception) {
        }
      }
      root.addView(call)
    }
    setContentView(root)
  }

  private fun goHome() {
    startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    finish()
  }

  @Deprecated("Back goes home, never back into the blocked app.")
  override fun onBackPressed() {
    goHome()
  }

  override fun onDestroy() {
    timer?.cancel()
    super.onDestroy()
  }
}
