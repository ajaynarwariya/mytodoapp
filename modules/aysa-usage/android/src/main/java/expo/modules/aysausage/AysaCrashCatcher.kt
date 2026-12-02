package expo.modules.aysausage

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Process
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.system.exitProcess

// Starts before the rest of the app. If Aysa crashes, it saves the error and opens a
// small screen that shows it, so it can be shared. Nothing is sent anywhere by itself.
class AysaCrashCatcher : ContentProvider() {
  override fun onCreate(): Boolean {
    val ctx = context?.applicationContext ?: return true
    install(ctx)
    return true
  }

  companion object {
    private const val FILE = "aysa-last-crash.txt"

    fun file(ctx: Context) = File(ctx.filesDir, FILE)

    fun install(ctx: Context) {
      val previous = Thread.getDefaultUncaughtExceptionHandler()
      Thread.setDefaultUncaughtExceptionHandler { thread, error ->
        try {
          val sw = StringWriter()
          error.printStackTrace(PrintWriter(sw))
          val version = try {
            ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName
          } catch (e: Exception) {
            "?"
          }
          val report = buildString {
            append("Aysa ").append(version).append(" crashed\n")
            append(SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())).append('\n')
            append("Phone: ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL)
            append(" · Android ").append(Build.VERSION.RELEASE).append(" (SDK ").append(Build.VERSION.SDK_INT).append(")\n")
            append("Thread: ").append(thread.name).append("\n\n")
            append(sw.toString().take(20000))
          }
          file(ctx).writeText(report)
          ctx.startActivity(
            Intent(ctx, AysaCrashActivity::class.java)
              .putExtra("report", report)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
          )
          Process.killProcess(Process.myPid())
          exitProcess(10)
        } catch (e: Throwable) {
          previous?.uncaughtException(thread, error)
        }
      }
    }
  }

  override fun query(uri: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
  override fun getType(uri: Uri): String? = null
  override fun insert(uri: Uri, values: ContentValues?): Uri? = null
  override fun delete(uri: Uri, s: String?, a: Array<out String>?): Int = 0
  override fun update(uri: Uri, v: ContentValues?, s: String?, a: Array<out String>?): Int = 0
}
