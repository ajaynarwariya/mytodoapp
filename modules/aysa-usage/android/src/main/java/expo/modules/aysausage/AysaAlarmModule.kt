package expo.modules.aysausage

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AysaAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AysaAlarm")

    Function("schedule") { id: String, atMs: Double, kind: String, title: String, body: String, extra: String ->
      AysaAlarms.schedule(context, id, atMs.toLong(), kind, title, body, extra)
    }

    // A notification that repeats every 30 seconds from `atMs` until stopNag or a snooze. `chain` names it.
    Function("scheduleNag") { id: String, atMs: Double, kind: String, title: String, body: String, chain: String ->
      AysaAlarms.schedule(context, id, atMs.toLong(), kind, title, body, "", "nag", 0L, chain)
    }

    Function("snoozeNag") { chain: String, kind: String, title: String, body: String, mins: Int ->
      AysaAlarms.snoozeChain(context, chain, kind, title, body, "", mins)
    }

    Function("stopNag") { chain: String ->
      AysaAlarms.stopNag(context, chain)
    }

    Function("nagSince") { chain: String ->
      AysaAlarms.nagSince(context, chain).toDouble()
    }

    Function("activeNags") {
      AysaAlarms.activeNags(context)
    }

    Function("cancelKind") { prefix: String ->
      AysaAlarms.cancelKind(context, prefix)
    }

    Function("takeEvents") {
      AysaAlarms.takeEvents(context)
    }

    // Android 14+ asks the person to allow full-screen alerts for apps that are not a phone or clock app.
    Function("canFullScreen") {
      if (Build.VERSION.SDK_INT >= 34) {
        context.getSystemService(NotificationManager::class.java)?.canUseFullScreenIntent() ?: false
      } else {
        true
      }
    }

    Function("openFullScreenSettings") {
      val i = if (Build.VERSION.SDK_INT >= 34) {
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + context.packageName))
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))
      }
      try {
        context.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (e: Exception) {
      }
    }
  }
}
