package com.bitdrive.dashboard

import android.app.Activity
import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Classic React Native module (option B) that requests a panel refresh-rate range
 * for the current window. Used by the low-power mode to drop the display to ~10 Hz.
 *
 * Android treats this as a hint: the system picks the closest display mode it supports.
 * Setting 0 restores the system default.
 */
class BitDriveDisplayModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "BitDriveDisplay"

    private fun foregroundActivity(): Activity? = getCurrentActivity()

    @ReactMethod
    fun setRefreshRateHint(hz: Double, promise: Promise) {
        val activity = foregroundActivity()
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No foreground activity to apply the hint to")
            return
        }

        activity.runOnUiThread {
            try {
                val attrs = activity.window.attributes
                // preferredRefreshRate (API 23+) is the only window-level refresh hint;
                // Android snaps it to the closest supported display mode.
                attrs.preferredRefreshRate = hz.toFloat()
                activity.window.attributes = attrs
                Log.i(
                    "BitDriveDisplay",
                    "hint=$hz applied=${attrs.preferredRefreshRate} display=${activity.display?.refreshRate}Hz",
                )

                val result = Arguments.createMap()
                result.putDouble("requested", hz)
                result.putDouble("windowMin", attrs.preferredRefreshRate.toDouble())
                result.putDouble("windowMax", attrs.preferredRefreshRate.toDouble())
                result.putDouble("windowRate", attrs.preferredRefreshRate.toDouble())
                result.putDouble("displayRefreshRate", activity.display?.refreshRate?.toDouble() ?: -1.0)
                promise.resolve(result)
            } catch (e: Exception) {
                promise.reject("SET_FAILED", e.message, e)
            }
        }
    }


    @ReactMethod
    fun getRefreshRateInfo(promise: Promise) {
        val activity = foregroundActivity()
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "No foreground activity")
            return
        }

        activity.runOnUiThread {
            try {
                val attrs = activity.window.attributes
                val display = activity.display
                val result = Arguments.createMap()
                result.putDouble("windowMin", attrs.preferredRefreshRate.toDouble())
                result.putDouble("windowMax", attrs.preferredRefreshRate.toDouble())
                result.putDouble("windowRate", attrs.preferredRefreshRate.toDouble())
                if (display != null) {
                    result.putDouble("displayRefreshRate", display.refreshRate.toDouble())
                    result.putString("displayMode", display.mode?.toString() ?: "")
                    val supported = Arguments.createArray()
                    display.supportedModes
                        .map { it.refreshRate.toDouble() }
                        .distinct()
                        .sorted()
                        .forEach { supported.pushDouble(it) }
                    result.putArray("supportedRefreshRates", supported)
                }
                promise.resolve(result)
            } catch (e: Exception) {
                promise.reject("INFO_FAILED", e.message, e)
            }
        }
    }
}
