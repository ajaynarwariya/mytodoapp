package expo.modules.aysausage

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.util.Calendar
import org.json.JSONObject

// The blocking rules the app writes (as JSON) and the checks the blocker runs.
// Mirrors blockReason() in src/lib/blocking.ts.
object BlockerRules {
  private const val PREFS = "aysa_block"
  private val usageCache = HashMap<String, Pair<Long, Long>>() // pkg -> (computed at, ms used today)

  fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun rules(context: Context): JSONObject? {
    val raw = prefs(context).getString("rules", null) ?: return null
    return try {
      JSONObject(raw)
    } catch (e: Exception) {
      null
    }
  }

  /** "limit", "bedtime", "focus" or null when the app may be used. */
  fun reason(context: Context, pkg: String): String? {
    if (pkg == context.packageName) return null
    val o = rules(context) ?: return null
    if (!o.optBoolean("enabled", false)) return null
    val never = o.optJSONArray("never")
    if (never != null) {
      for (i in 0 until never.length()) if (never.optString(i) == pkg) return null
    }
    val app = o.optJSONObject("apps")?.optJSONObject(pkg) ?: return null
    if (app.optString("mode") != "strict") return null
    val now = System.currentTimeMillis()
    if (prefs(context).getLong("unlocked_$pkg", 0L) > now) return null
    if (o.optBoolean("focusBlock", false) && o.optLong("focusUntil", 0L) > now) return "focus"
    if (o.optBoolean("bedtimeBlock", false) && inWindow(o.optString("sleep", "23:00"), o.optString("wake", "07:00"))) return "bedtime"
    val limit = app.optInt("limit", 0)
    if (limit > 0 && usedMs(context, pkg) >= limit * 60_000L) return "limit"
    return null
  }

  private fun minutesOf(t: String): Int {
    val parts = t.split(":")
    return (parts.getOrNull(0)?.toIntOrNull() ?: 0) * 60 + (parts.getOrNull(1)?.toIntOrNull() ?: 0)
  }

  fun inWindow(from: String, to: String): Boolean {
    val c = Calendar.getInstance()
    val n = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE)
    val a = minutesOf(from)
    val b = minutesOf(to)
    return if (a <= b) n in a until b else n >= a || n < b
  }

  private fun midnight(): Long {
    val c = Calendar.getInstance()
    c.set(Calendar.HOUR_OF_DAY, 0)
    c.set(Calendar.MINUTE, 0)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c.timeInMillis
  }

  /** Foreground time of one app since midnight. Cached for 30 seconds. */
  fun usedMs(context: Context, pkg: String): Long {
    val now = System.currentTimeMillis()
    usageCache[pkg]?.let { (at, ms) -> if (now - at < 30_000) return ms }
    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = usm.queryEvents(midnight(), now)
    val e = UsageEvents.Event()
    var since = -1L
    var total = 0L
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      when (e.eventType) {
        1 -> if (e.packageName == pkg && since < 0) since = e.timeStamp // resumed
        2, 23 -> if (e.packageName == pkg && since >= 0) { // paused / stopped
          total += e.timeStamp - since
          since = -1
        }
        16 -> if (since >= 0) { // screen off
          total += e.timeStamp - since
          since = -1
        }
      }
    }
    if (since >= 0) total += now - since
    usageCache[pkg] = Pair(now, total)
    return total
  }

  private fun dayKey(): String {
    val c = Calendar.getInstance()
    return "${c.get(Calendar.YEAR)}-${c.get(Calendar.MONTH) + 1}-${c.get(Calendar.DAY_OF_MONTH)}"
  }

  fun unlocksUsed(context: Context): Int = prefs(context).getInt("unlocks_${dayKey()}", 0)

  fun grantUnlock(context: Context, pkg: String, minutes: Int) {
    val p = prefs(context)
    p.edit()
      .putInt("unlocks_${dayKey()}", unlocksUsed(context) + 1)
      .putLong("unlocked_$pkg", System.currentTimeMillis() + minutes * 60_000L)
      .apply()
  }
}
