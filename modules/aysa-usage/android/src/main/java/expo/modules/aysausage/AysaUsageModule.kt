package expo.modules.aysausage

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.util.Base64
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream

// UsageEvents.Event type values. Written as numbers so they compile on every API level.
private const val ACTIVITY_RESUMED = 1 // also MOVE_TO_FOREGROUND
private const val ACTIVITY_PAUSED = 2 // also MOVE_TO_BACKGROUND
private const val ACTIVITY_STOPPED = 23
private const val SCREEN_INTERACTIVE = 15
private const val SCREEN_NON_INTERACTIVE = 16
private const val KEYGUARD_HIDDEN = 18

class AysaUsageModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AysaUsage")

    Function("hasUsageAccess") {
      hasUsageAccess()
    }

    Function("openUsageAccessSettings") {
      val withPackage = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        .setData(Uri.parse("package:" + context.packageName))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (!tryStart(withPackage)) {
        tryStart(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    // Foreground time per app between two moments (ms since epoch).
    AsyncFunction("getAppUsage") { startMs: Double, endMs: Double ->
      appUsage(startMs.toLong(), endMs.toLong())
    }

    // Screen on/off and unlock events, for unlock counts, sleep guess and eye-rest.
    AsyncFunction("getScreenEvents") { startMs: Double, endMs: Double ->
      screenEvents(startMs.toLong(), endMs.toLong())
    }

    // App icon as a base64 PNG (no data: prefix), or null.
    AsyncFunction("getAppIcon") { packageName: String, size: Int ->
      appIcon(packageName, size)
    }

    Function("isIgnoringBatteryOptimizations") {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    Function("openBatteryOptimization") {
      val ask = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
        .setData(Uri.parse("package:" + context.packageName))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (!tryStart(ask)) {
        tryStart(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    // Opens the phone maker's "autostart" screen if there is one; otherwise Aysa's app info page.
    // Returns "autostart" or "appInfo".
    Function("openAutostartSettings") {
      val candidates = listOf(
        ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
        ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
        ComponentName("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
        ComponentName("com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"),
        ComponentName("com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity"),
        ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
        ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"),
        ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"),
      )
      for (c in candidates) {
        val i = Intent().setComponent(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (tryStart(i)) return@Function "autostart"
      }
      openAppInfo()
      "appInfo"
    }

    Function("openAppInfo") {
      openAppInfo()
    }
  }

  private fun tryStart(intent: Intent): Boolean {
    return try {
      context.startActivity(intent)
      true
    } catch (e: Exception) {
      false
    }
  }

  private fun openAppInfo() {
    tryStart(
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
        .setData(Uri.parse("package:" + context.packageName))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )
  }

  private fun hasUsageAccess(): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  private fun homePackages(): Set<String> {
    val pm = context.packageManager
    val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    return pm.queryIntentActivities(home, 0).map { it.activityInfo.packageName }.toSet()
  }

  private fun appUsage(start: Long, end: Long): List<Map<String, Any?>> {
    if (!hasUsageAccess()) return emptyList()
    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = usm.queryEvents(start, end)
    val event = UsageEvents.Event()
    val openSince = HashMap<String, Long>()
    val totals = HashMap<String, Long>()
    val opens = HashMap<String, Int>()
    var lastForeground: String? = null

    fun close(pkg: String, at: Long) {
      val since = openSince.remove(pkg) ?: return
      if (at > since) totals[pkg] = (totals[pkg] ?: 0L) + (at - since)
    }

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val pkg = event.packageName ?: continue
      val t = event.timeStamp
      when (event.eventType) {
        ACTIVITY_RESUMED -> {
          if (!openSince.containsKey(pkg)) openSince[pkg] = t
          if (lastForeground != pkg) opens[pkg] = (opens[pkg] ?: 0) + 1
          lastForeground = pkg
        }
        ACTIVITY_PAUSED, ACTIVITY_STOPPED -> close(pkg, t)
        SCREEN_NON_INTERACTIVE -> {
          for (p in openSince.keys.toList()) close(p, t)
          lastForeground = null
        }
      }
    }
    val stop = minOf(end, System.currentTimeMillis())
    for (p in openSince.keys.toList()) close(p, stop)

    val pm = context.packageManager
    val hidden = homePackages() + setOf("com.android.systemui", "android")
    return totals
      .filter { (pkg, ms) -> ms >= 1000 && pkg !in hidden }
      .map { (pkg, ms) ->
        var label: String = pkg
        var system = false
        try {
          val info = pm.getApplicationInfo(pkg, 0)
          label = pm.getApplicationLabel(info).toString()
          system = (info.flags and ApplicationInfo.FLAG_SYSTEM) != 0 &&
            (info.flags and ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0
        } catch (e: PackageManager.NameNotFoundException) {
          // Uninstalled since; keep the package name.
        }
        mapOf(
          "packageName" to pkg,
          "label" to label,
          "totalMs" to ms.toDouble(),
          "opens" to (opens[pkg] ?: 0),
          "system" to system,
        )
      }
      .sortedByDescending { it["totalMs"] as Double }
  }

  private fun screenEvents(start: Long, end: Long): List<Map<String, Any>> {
    if (!hasUsageAccess()) return emptyList()
    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = usm.queryEvents(start, end)
    val event = UsageEvents.Event()
    val out = ArrayList<Map<String, Any>>()
    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val type = when (event.eventType) {
        SCREEN_INTERACTIVE -> "on"
        SCREEN_NON_INTERACTIVE -> "off"
        KEYGUARD_HIDDEN -> "unlock"
        else -> null
      } ?: continue
      out.add(mapOf("t" to event.timeStamp.toDouble(), "type" to type))
    }
    return out
  }

  private fun appIcon(packageName: String, size: Int): String? {
    return try {
      val drawable = context.packageManager.getApplicationIcon(packageName)
      val px = size.coerceIn(16, 256)
      val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      drawable.setBounds(0, 0, px, px)
      drawable.draw(canvas)
      val stream = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
      Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
    } catch (e: Exception) {
      null
    }
  }
}
