package expo.modules.aysausage

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

// Home-screen widget. Shows what the app last saved, and lets you add a glass of water
// without opening the app (the app picks up those glasses the next time it runs).
class AysaWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, build(context))
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == ACTION_ADD_GLASS) {
      val p = prefs(context)
      p.edit()
        .putInt("pending", p.getInt("pending", 0) + 1)
        .putInt("glasses", p.getInt("glasses", 0) + 1)
        .apply()
      refreshAll(context)
    }
  }

  companion object {
    const val ACTION_ADD_GLASS = "expo.modules.aysausage.ADD_GLASS"

    fun prefs(context: Context) = context.getSharedPreferences("aysa_widget", Context.MODE_PRIVATE)

    fun refreshAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, AysaWidgetProvider::class.java))
      for (id in ids) manager.updateAppWidget(id, build(context))
    }

    private fun build(context: Context): RemoteViews {
      val p = prefs(context)
      val views = RemoteViews(context.packageName, R.layout.aysa_widget)
      val glasses = p.getInt("glasses", 0)
      val goal = p.getInt("goal", 8)
      views.setTextViewText(R.id.aysa_widget_title, p.getString("title", "Aysa"))
      views.setTextViewText(R.id.aysa_widget_water, "Water $glasses/$goal")
      views.setTextViewText(R.id.aysa_widget_steps, p.getString("steps", ""))
      views.setTextViewText(R.id.aysa_widget_score, p.getString("score", ""))
      views.setTextViewText(R.id.aysa_widget_next, p.getString("next", "Open Aysa to plan your day"))

      val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      val add = Intent(context, AysaWidgetProvider::class.java).setAction(ACTION_ADD_GLASS)
      views.setOnClickPendingIntent(R.id.aysa_widget_add, PendingIntent.getBroadcast(context, 1, add, flags))

      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { launch ->
        views.setOnClickPendingIntent(R.id.aysa_widget_root, PendingIntent.getActivity(context, 2, launch, flags))
      }
      return views
    }
  }
}
