package expo.modules.aysausage

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.lang.ref.WeakReference

// Alarm-style reminders for water and medicine: exact time (AlarmManager.setAlarmClock),
// a ringing full-screen alert like an incoming call. Logging the glass or dose happens inside the app.
object AysaAlarms {
  const val CHANNEL = "aysa_alarm_v1"
  const val NOTIF_ID = 7301
  const val ACTION_FIRE = "expo.modules.aysausage.ALARM_FIRE"
  const val ACTION_OPEN = "expo.modules.aysausage.ALARM_OPEN"
  const val ACTION_SNOOZE = "expo.modules.aysausage.ALARM_SNOOZE"
  const val ACTION_DISMISS = "expo.modules.aysausage.ALARM_DISMISS"
  private const val SNOOZE_MS = 10 * 60_000L
  private val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  /** The alarm screen that is showing, so a notification button can close it. */
  var screen: WeakReference<android.app.Activity>? = null

  fun prefs(ctx: Context) = ctx.getSharedPreferences("aysa_alarms", Context.MODE_PRIVATE)

  private fun fireIntent(ctx: Context, id: String) =
    Intent(ctx, AysaAlarmReceiver::class.java).setAction(ACTION_FIRE).putExtra("id", id)

  /** Rings at `at` (ms). `kind` is "water", "med" or "task"; `extra` is passed back with the button the person taps. */
  fun schedule(ctx: Context, id: String, at: Long, kind: String, title: String, body: String, extra: String, style: String = "alarm", nagStart: Long = 0L, chain: String = "") {
    val am = ctx.getSystemService(AlarmManager::class.java) ?: return
    val i = fireIntent(ctx, id).putExtra("kind", kind).putExtra("title", title).putExtra("body", body).putExtra("extra", extra)
      .putExtra("style", style).putExtra("nagStart", nagStart).putExtra("chain", chain.ifEmpty { kind })
    val fire = PendingIntent.getBroadcast(ctx, id.hashCode(), i, FLAGS)
    val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent()
    val show = PendingIntent.getActivity(ctx, id.hashCode(), launch, FLAGS)
    try {
      val exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
      if (exact && style == "nag") {
        // Repeating reminders: exact, but without the alarm-clock icon in the status bar.
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire)
      } else if (exact) {
        am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), fire)
      } else {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire)
      }
    } catch (e: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire)
    }
    val ids = HashSet(prefs(ctx).getStringSet("ids", emptySet()) ?: emptySet())
    ids.add(id)
    prefs(ctx).edit().putStringSet("ids", ids).apply()
  }

  /** Cancels every scheduled alarm whose id starts with `prefix` (e.g. "water:"). Snoozes are kept. */
  fun cancelKind(ctx: Context, prefix: String) {
    val am = ctx.getSystemService(AlarmManager::class.java) ?: return
    val ids = HashSet(prefs(ctx).getStringSet("ids", emptySet()) ?: emptySet())
    val gone = ids.filter { it.startsWith(prefix) }
    for (id in gone) {
      val pi = PendingIntent.getBroadcast(ctx, id.hashCode(), fireIntent(ctx, id), FLAGS)
      am.cancel(pi)
      pi.cancel()
    }
    ids.removeAll(gone.toSet())
    prefs(ctx).edit().putStringSet("ids", ids).apply()
  }

  /** Cancels the one alarm with exactly this id. */
  fun cancelOne(ctx: Context, id: String) {
    val am = ctx.getSystemService(AlarmManager::class.java) ?: return
    val pi = PendingIntent.getBroadcast(ctx, id.hashCode(), fireIntent(ctx, id), FLAGS)
    am.cancel(pi)
    pi.cancel()
    forget(ctx, id)
  }

  fun forget(ctx: Context, id: String) {
    val ids = HashSet(prefs(ctx).getStringSet("ids", emptySet()) ?: emptySet())
    if (ids.remove(id)) prefs(ctx).edit().putStringSet("ids", ids).apply()
  }

  private fun ensureChannel(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
    val ch = NotificationChannel(CHANNEL, "Alarms (water and medicine)", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings like an alarm until you respond"
      setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 800, 600, 800, 600, 800)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    nm.createNotificationChannel(ch)
  }

  private fun actionIntent(ctx: Context, action: String, src: Intent, code: Int): PendingIntent {
    val i = Intent(ctx, AysaAlarmReceiver::class.java).setAction(action).putExtras(src)
    return PendingIntent.getBroadcast(ctx, code, i, FLAGS)
  }

  /** Opens Aysa where this reminder belongs: Water, Medicine, or the task list. */
  fun openAppIntent(ctx: Context, kind: String): Intent {
    val link = when (kind) {
      "med" -> "aysa://health?section=medicine"
      "task" -> "aysa://plan?section=tasks"
      else -> "aysa://health?section=water"
    }
    return Intent(Intent.ACTION_VIEW, android.net.Uri.parse(link))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
  }

  /** "Open Aysa" on the notification: goes through the alarm screen, which stops the ringing and opens the app. */
  private fun openAction(ctx: Context, src: Intent): PendingIntent {
    val i = Intent(ctx, AysaAlarmActivity::class.java).putExtras(src).putExtra("open", true)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(ctx, NOTIF_ID + 1, i, FLAGS)
  }

  /** Shows the ringing alert. On a locked or sleeping phone it opens the full-screen alarm. */
  fun ring(ctx: Context, src: Intent) {
    ensureChannel(ctx)
    val kind = src.getStringExtra("kind") ?: "water"
    val title = src.getStringExtra("title") ?: "Aysa"
    val body = src.getStringExtra("body") ?: ""
    val screenIntent = Intent(ctx, AysaAlarmActivity::class.java)
      .putExtras(src)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
    val full = PendingIntent.getActivity(ctx, NOTIF_ID, screenIntent, FLAGS)
    val icon = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName).takeIf { it != 0 }
      ?: android.R.drawable.ic_lock_idle_alarm
    val n = NotificationCompat.Builder(ctx, CHANNEL)
      .setSmallIcon(icon)
      .setContentTitle(title)
      .setContentText(body)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setFullScreenIntent(full, true)
      .setContentIntent(full)
      .setOngoing(true)
      .setAutoCancel(false)
      .setTimeoutAfter(90_000)
      .addAction(0, "Open Aysa", openAction(ctx, src))
      .addAction(0, "Snooze 10 min", actionIntent(ctx, ACTION_SNOOZE, src, NOTIF_ID + 2))
      .build()
    n.flags = n.flags or Notification.FLAG_INSISTENT // keep ringing until answered
    try {
      ctx.getSystemService(NotificationManager::class.java)?.notify(NOTIF_ID, n)
    } catch (e: SecurityException) {
      // Notifications not allowed: nothing can ring.
    }
  }

  /** A button was tapped (on the alarm screen or the notification). */
  fun handle(ctx: Context, action: String, src: Intent) {
    ctx.getSystemService(NotificationManager::class.java)?.cancel(NOTIF_ID)
    val kind = src.getStringExtra("kind") ?: "water"
    val extra = src.getStringExtra("extra") ?: ""
    when (action) {
      ACTION_OPEN -> record(ctx, kind, "open", extra)
      ACTION_SNOOZE -> {
        val id = "snooze:${src.getStringExtra("id") ?: kind}:${System.currentTimeMillis()}"
        schedule(ctx, id, System.currentTimeMillis() + SNOOZE_MS, kind, src.getStringExtra("title") ?: "Aysa", src.getStringExtra("body") ?: "", extra)
        record(ctx, kind, "snooze", extra)
      }
      else -> record(ctx, kind, "dismiss", extra)
    }
    screen?.get()?.finish()
    screen = null
  }

  // ---------- Repeating reminders ("nag") ----------
  // A normal notification that comes back every 30 seconds until the app stops it (glass logged, dose taken,
  // task done) or the person snoozes it from the notification. Stops by itself after 30 minutes.
  // Each reminder is a "chain": "water", "med:<id>:<day>:<time>" or "task:<id>", with its own notification.

  const val NAG_CHANNEL = "aysa_nag_v1"
  const val ACTION_NAG_SNOOZE = "expo.modules.aysausage.NAG_SNOOZE"
  private const val NAG_NOTIF = 7320
  private const val NAG_EVERY_MS = 30_000L
  private const val NAG_FOR_MS = 30 * 60_000L
  private val SNOOZES = listOf(15 to "Snooze 15 min", 30 to "30 min", 60 to "1 hour")

  private fun chainOf(src: Intent) = src.getStringExtra("chain") ?: src.getStringExtra("kind") ?: "water"
  private fun nagNext(chain: String) = "nag:$chain"
  private fun nagNotif(chain: String) = if (chain == "water") NAG_NOTIF else NAG_NOTIF + 1 + Math.floorMod(chain.hashCode(), 50_000)

  private fun chains(ctx: Context): MutableSet<String> = HashSet(prefs(ctx).getStringSet("nagChains", emptySet()) ?: emptySet())
  private fun saveChains(ctx: Context, set: Set<String>) = prefs(ctx).edit().putStringSet("nagChains", set).apply()

  private fun ensureNagChannel(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
    if (nm.getNotificationChannel(NAG_CHANNEL) != null) return
    val ch = NotificationChannel(NAG_CHANNEL, "Reminders that repeat until done", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Water, medicine and task reminders that come back every 30 seconds until you act or snooze"
      enableVibration(true)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannel(ch)
  }

  /** Since when this reminder has been waiting (0 = none). A glass logged after this stops the water one. */
  fun nagSince(ctx: Context, chain: String): Long = prefs(ctx).getLong("nagSince_$chain", 0L)

  /** Reminders that are repeating or snoozed right now. */
  fun activeNags(ctx: Context): String = JSONArray(chains(ctx).toList()).toString()

  /** Shows the reminder and books the next one 30 seconds later. */
  fun nag(ctx: Context, src: Intent) {
    ensureNagChannel(ctx)
    val kind = src.getStringExtra("kind") ?: "water"
    val chain = chainOf(src)
    val title = src.getStringExtra("title") ?: "Aysa"
    val body = src.getStringExtra("body") ?: ""
    val extra = src.getStringExtra("extra") ?: ""
    val now = System.currentTimeMillis()
    val start = src.getLongExtra("nagStart", 0L).takeIf { it > 0 } ?: now
    if (nagSince(ctx, chain) == 0L) prefs(ctx).edit().putLong("nagSince_$chain", start).apply()
    saveChains(ctx, chains(ctx).apply { add(chain) })
    if (now - start > NAG_FOR_MS) return // 30 minutes without an answer: leave the last one showing and stop
    val id = nagNotif(chain)
    val icon = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName).takeIf { it != 0 }
      ?: android.R.drawable.ic_dialog_info
    val open = PendingIntent.getActivity(ctx, id, openAppIntent(ctx, kind), FLAGS)
    val b = NotificationCompat.Builder(ctx, NAG_CHANNEL)
      .setSmallIcon(icon)
      .setContentTitle(title)
      .setContentText(body)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(open)
      .setAutoCancel(true)
      .setOnlyAlertOnce(false) // sound and vibrate every time it comes back
    SNOOZES.forEachIndexed { n, (mins, label) ->
      val i = Intent(ctx, AysaAlarmReceiver::class.java).setAction(ACTION_NAG_SNOOZE).putExtras(src).putExtra("chain", chain).putExtra("mins", mins)
      // Request codes are spread per chain so each notification keeps its own buttons.
      b.addAction(0, label, PendingIntent.getBroadcast(ctx, id * 4 + 1 + n, i, FLAGS))
    }
    try {
      ctx.getSystemService(NotificationManager::class.java)?.notify(id, b.build())
    } catch (e: SecurityException) {
      return
    }
    schedule(ctx, nagNext(chain), now + NAG_EVERY_MS, kind, title, body, extra, "nag", start, chain)
  }

  /** Snooze: quiet now, then start reminding again after `mins`. Used by the notification buttons and the app. */
  fun snoozeChain(ctx: Context, chain: String, kind: String, title: String, body: String, extra: String, mins: Int) {
    val now = System.currentTimeMillis()
    val at = now + mins * 60_000L
    ctx.getSystemService(NotificationManager::class.java)?.cancel(nagNotif(chain))
    cancelOne(ctx, nagNext(chain))
    // Water: the regular reminders wait too; the app plans them again after the snooze.
    if (chain == "water") cancelKind(ctx, "water:")
    // Anything logged from now on (a glass, the dose, the task) cancels the snoozed reminder too.
    prefs(ctx).edit().putLong("nagSince_$chain", now).apply()
    saveChains(ctx, chains(ctx).apply { add(chain) })
    schedule(ctx, nagNext(chain), at, kind, title, body, extra, "nag", at, chain)
    record(ctx, kind, "snooze", extra, chain, at)
  }

  fun snoozeNag(ctx: Context, src: Intent) {
    snoozeChain(ctx, chainOf(src), src.getStringExtra("kind") ?: "water", src.getStringExtra("title") ?: "Aysa",
      src.getStringExtra("body") ?: "", src.getStringExtra("extra") ?: "", src.getIntExtra("mins", 15))
  }

  /** Stops a repeating (or snoozed) reminder: the glass was logged, the dose taken, the task done, or reminders turned off. */
  fun stopNag(ctx: Context, chain: String) {
    cancelOne(ctx, nagNext(chain))
    ctx.getSystemService(NotificationManager::class.java)?.cancel(nagNotif(chain))
    prefs(ctx).edit().remove("nagSince_$chain").apply()
    saveChains(ctx, chains(ctx).apply { remove(chain) })
  }

  private fun record(ctx: Context, kind: String, action: String, extra: String, chain: String = kind, until: Long = 0L) {
    val arr = try { JSONArray(prefs(ctx).getString("events", "[]")) } catch (e: Exception) { JSONArray() }
    arr.put(JSONObject().put("kind", kind).put("action", action).put("extra", extra).put("at", System.currentTimeMillis())
      .put("chain", chain).put("until", until))
    prefs(ctx).edit().putString("events", arr.toString()).apply()
  }

  /** Buttons tapped since last time, as JSON; clears them. */
  fun takeEvents(ctx: Context): String {
    val s = prefs(ctx).getString("events", "[]") ?: "[]"
    prefs(ctx).edit().putString("events", "[]").apply()
    return s
  }
}
