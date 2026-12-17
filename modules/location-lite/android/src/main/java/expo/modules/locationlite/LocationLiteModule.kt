package expo.modules.locationlite

import android.content.Context
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.core.location.LocationManagerCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * 用 Android 自带的 LocationManager 取一次当前位置。
 *
 * expo-location 在 Android 上走的是 Google Play 服务的 FusedLocationProvider，
 * 没有 GMS 的手机（大部分国行机型）永远拿不到点，只能一直超时。
 * 这里直接监听 GPS / 网络定位源，拿到第一个点就返回，不依赖 Google。
 */
class LocationLiteModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LocationLite")

    AsyncFunction("getCurrentPosition") { timeoutMs: Int, promise: Promise ->
      val context = appContext.reactContext
      val manager = context?.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
      if (context == null || manager == null || !LocationManagerCompat.isLocationEnabled(manager)) {
        promise.resolve(null)
        return@AsyncFunction
      }

      val main = Handler(Looper.getMainLooper())
      var done = false
      var listener: LocationListener? = null
      var best: Location? = null

      fun finish(location: Location?) {
        if (done) return
        done = true
        main.removeCallbacksAndMessages(null)
        listener?.let { l -> runCatching { manager.removeUpdates(l) } }
        promise.resolve(format(location))
      }

      val providers = ArrayList<String>(2)
      if (manager.isProviderEnabled(LocationManager.GPS_PROVIDER)) providers.add(LocationManager.GPS_PROVIDER)
      if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) providers.add(LocationManager.NETWORK_PROVIDER)

      for (p in providers) {
        val l = runCatching { manager.getLastKnownLocation(p) }.getOrNull() ?: continue
        if (best == null || l.time > best!!.time) best = l
      }

      // 系统缓存的位置如果够新（5 分钟内），直接用它，不用等搜星
      val cached = best
      if (cached != null && System.currentTimeMillis() - cached.time < 5 * 60 * 1000) {
        finish(cached)
        return@AsyncFunction
      }

      val locationListener = object : LocationListener {
        override fun onLocationChanged(location: Location) = finish(location)
        override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
        override fun onProviderEnabled(provider: String) {}
        override fun onProviderDisabled(provider: String) {}
      }
      listener = locationListener

      var registered = false
      for (p in providers) {
        val ok = runCatching {
          manager.requestLocationUpdates(p, 1000L, 0f, locationListener, Looper.getMainLooper())
          true
        }.getOrDefault(false)
        if (ok) registered = true
      }

      if (!registered) {
        finish(best)
        return@AsyncFunction
      }

      main.postDelayed({ finish(best) }, timeoutMs.toLong())
    }
  }

  private fun format(location: Location?): Map<String, Any?>? {
    if (location == null) return null
    return mapOf(
      "latitude" to location.latitude,
      "longitude" to location.longitude,
      "accuracy" to if (location.hasAccuracy()) location.accuracy.toDouble() else -1.0
    )
  }
}
