package expo.modules.aysausage

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

// Shows the saved crash report with Share, Copy and Try again buttons.
// Runs in its own process, so it still works when the app itself keeps crashing.
class AysaCrashActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val report = intent.getStringExtra("report")
      ?: try { AysaCrashCatcher.file(this).readText() } catch (e: Exception) { "No crash report saved." }
    val pad = (16 * resources.displayMetrics.density).toInt()

    val title = TextView(this).apply {
      text = "Aysa closed because of an error"
      textSize = 20f
      setTypeface(typeface, Typeface.BOLD)
      setTextColor(Color.parseColor("#0F6B5C"))
    }
    val hint = TextView(this).apply {
      text = "Please tap Share and send this to whoever is fixing Aysa. It only contains the error, no personal data."
      textSize = 15f
      setTextColor(Color.parseColor("#33403D"))
      setPadding(0, pad / 2, 0, pad / 2)
    }
    val share = Button(this).apply {
      text = "Share error"
      setOnClickListener {
        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, report), "Share error"))
      }
    }
    val copy = Button(this).apply {
      text = "Copy"
      setOnClickListener {
        (getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Aysa error", report))
        Toast.makeText(this@AysaCrashActivity, "Copied", Toast.LENGTH_SHORT).show()
      }
    }
    val retry = Button(this).apply {
      text = "Try again"
      setOnClickListener {
        packageManager.getLaunchIntentForPackage(packageName)?.let {
          startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
        }
        finish()
      }
    }
    val buttons = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      addView(share); addView(copy); addView(retry)
    }
    val body = TextView(this).apply {
      text = report
      textSize = 12f
      typeface = Typeface.MONOSPACE
      setTextColor(Color.parseColor("#1B2422"))
      setTextIsSelectable(true)
    }
    val col = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(pad, pad * 3, pad, pad * 2)
      setBackgroundColor(Color.parseColor("#F4F7F6"))
      addView(title); addView(hint); addView(buttons); addView(body)
    }
    setContentView(ScrollView(this).apply {
      setBackgroundColor(Color.parseColor("#F4F7F6"))
      addView(col)
    })
  }
}
