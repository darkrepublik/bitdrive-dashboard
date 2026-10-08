package com.bitdrive.dashboard

import android.content.Context
import android.content.SharedPreferences

/**
 * Reads/writes widget telemetry data via SharedPreferences.
 * The React Native layer writes to this, the widget reads from it.
 */
object WidgetDataManager {
    private const val PREFS_NAME = "bitdrive_widget_data"

    data class TelemetryData(
        val speed: String = "--",
        val speedUnit: String = "KM/H",
        val voltage: String = "--",
        val batteryPct: String = "--",
        val tempFet: String = "--",
        val connected: Boolean = false
    )

    fun write(context: Context, data: TelemetryData) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString("speed", data.speed)
            .putString("speedUnit", data.speedUnit)
            .putString("voltage", data.voltage)
            .putString("batteryPct", data.batteryPct)
            .putString("tempFet", data.tempFet)
            .putBoolean("connected", data.connected)
            .apply()
    }

    fun read(context: Context): TelemetryData {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return TelemetryData(
            speed = prefs.getString("speed", "--") ?: "--",
            speedUnit = prefs.getString("speedUnit", "KM/H") ?: "KM/H",
            voltage = prefs.getString("voltage", "--") ?: "--",
            batteryPct = prefs.getString("batteryPct", "--") ?: "--",
            tempFet = prefs.getString("tempFet", "--") ?: "--",
            connected = prefs.getBoolean("connected", false)
        )
    }
}
