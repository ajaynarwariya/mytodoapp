package expo.modules.aysausage

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Reads received SMS (inbox) so Aysa can turn bank messages into expenses.
// Everything stays on the phone; nothing is sent anywhere.
class AysaSmsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AysaSms")

    Function("hasSmsPermission") {
      ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED
    }

    // Messages received after `sinceMs`, oldest first, at most `limit`.
    AsyncFunction("readInbox") { sinceMs: Double, limit: Int ->
      readInbox(sinceMs.toLong(), limit)
    }
  }

  private fun readInbox(since: Long, limit: Int): List<Map<String, Any>> {
    if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
      return emptyList()
    }
    val out = ArrayList<Map<String, Any>>()
    val uri = Uri.parse("content://sms/inbox")
    val projection = arrayOf("_id", "address", "body", "date")
    context.contentResolver.query(uri, projection, "date > ?", arrayOf(since.toString()), "date ASC")?.use { c ->
      val iId = c.getColumnIndexOrThrow("_id")
      val iAddr = c.getColumnIndexOrThrow("address")
      val iBody = c.getColumnIndexOrThrow("body")
      val iDate = c.getColumnIndexOrThrow("date")
      while (c.moveToNext() && out.size < limit) {
        out.add(
          mapOf(
            "id" to c.getLong(iId).toString(),
            "address" to (c.getString(iAddr) ?: ""),
            "body" to (c.getString(iBody) ?: ""),
            "date" to c.getLong(iDate).toDouble(),
          )
        )
      }
    }
    return out
  }
}
