package expo.modules.aysausage

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AysaAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    when (intent.action) {
      AysaAlarms.ACTION_FIRE -> {
        intent.getStringExtra("id")?.let { AysaAlarms.forget(ctx, it) }
        if (intent.getStringExtra("style") == "nag") AysaAlarms.nag(ctx, intent) else AysaAlarms.ring(ctx, intent)
      }
      AysaAlarms.ACTION_NAG_SNOOZE -> AysaAlarms.snoozeNag(ctx, intent)
      AysaAlarms.ACTION_SNOOZE, AysaAlarms.ACTION_DISMISS -> AysaAlarms.handle(ctx, intent.action!!, intent)
    }
  }
}
