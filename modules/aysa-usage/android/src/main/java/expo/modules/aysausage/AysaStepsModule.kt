package expo.modules.aysausage

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicBoolean

// Reads Android's hardware step counter: total steps since the phone last restarted.
class AysaStepsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AysaSteps")

    Function("hasStepSensor") {
      val sm = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
      sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null
    }

    // Resolves with the current counter value, or null if there is no sensor or no reading within 4 s.
    AsyncFunction("readStepCounter") { promise: Promise ->
      val sm = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
      val sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
      if (sensor == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      val done = AtomicBoolean(false)
      val handler = Handler(Looper.getMainLooper())
      lateinit var listener: SensorEventListener
      listener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent) {
          if (done.compareAndSet(false, true)) {
            sm.unregisterListener(listener)
            promise.resolve(event.values[0].toDouble())
          }
        }
        override fun onAccuracyChanged(s: Sensor?, accuracy: Int) {}
      }
      handler.post {
        sm.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
      }
      handler.postDelayed({
        if (done.compareAndSet(false, true)) {
          sm.unregisterListener(listener)
          promise.resolve(null)
        }
      }, 4000)
    }
  }
}
