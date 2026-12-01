package expo.modules.aysausage

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

// Lets the app push today's numbers to the home-screen widget and collect glasses added there.
class AysaWidgetModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AysaWidget")

    Function("update") { json: String ->
      val o = JSONObject(json)
      AysaWidgetProvider.prefs(context).edit()
        .putString("title", o.optString("title", "Aysa"))
        .putInt("glasses", o.optInt("glasses", 0))
        .putInt("goal", o.optInt("goal", 8))
        .putString("steps", o.optString("steps", ""))
        .putString("score", o.optString("score", ""))
        .putString("next", o.optString("next", ""))
        .apply()
      AysaWidgetProvider.refreshAll(context)
    }

    // Glasses added from the widget since last time; resets the count.
    Function("takePendingGlasses") {
      val p = AysaWidgetProvider.prefs(context)
      val n = p.getInt("pending", 0)
      if (n > 0) p.edit().putInt("pending", 0).apply()
      n
    }
  }
}
