package expo.modules.aysausage

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AysaBlockerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AysaBlocker")

    Function("isServiceEnabled") {
      val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: ""
      enabled.split(':').any { it.startsWith(context.packageName + "/") && it.endsWith("AysaBlockerService") }
    }

    Function("openAccessibilitySettings") {
      try {
        context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (e: Exception) {
      }
    }

    // Xiaomi: "Display pop-up windows while running in the background", needed for the block screen.
    Function("openXiaomiPopupPermission") {
      val miui = Intent("miui.intent.action.APP_PERM_EDITOR")
        .setComponent(ComponentName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity"))
        .putExtra("extra_pkgname", context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(miui)
        true
      } catch (e: Exception) {
        try {
          context.startActivity(
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
              .setData(Uri.parse("package:" + context.packageName))
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          )
        } catch (e2: Exception) {
        }
        false
      }
    }

    Function("setRules") { json: String ->
      BlockerRules.prefs(context).edit().putString("rules", json).apply()
    }

    Function("unlocksUsedToday") {
      BlockerRules.unlocksUsed(context)
    }
  }
}
