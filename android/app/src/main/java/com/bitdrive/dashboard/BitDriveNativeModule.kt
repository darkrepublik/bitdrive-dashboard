package com.bitdrive.dashboard

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Native module bridging React Native ↔ Android native features:
 * - Background BLE foreground service
 * - Home screen widget data updates
 */
class BitDriveNativeModule : Module() {

    override fun definition() = ModuleDefinition {
        Name("BitDriveNative")

        // Start foreground service for background BLE
        AsyncFunction("startBackgroundService") {
            val context = appContext.reactContext
            if (context != null) {
                BackgroundBleService.start(context)
            }
        }

        // Stop foreground service
        AsyncFunction("stopBackgroundService") {
            val context = appContext.reactContext
            if (context != null) {
                BackgroundBleService.stop(context)
            }
        }

        // Write telemetry data to SharedPreferences for the widget
        Function("updateWidgetData") { speed: String, speedUnit: String, voltage: String, batteryPct: String, tempFet: String, connected: Boolean ->
            val context = appContext.reactContext ?: return@Function
            WidgetDataManager.write(context, WidgetDataManager.TelemetryData(
                speed = speed,
                speedUnit = speedUnit,
                voltage = voltage,
                batteryPct = batteryPct,
                tempFet = tempFet,
                connected = connected
            ))

            // Trigger widget update
            try {
                val widgetIntent = android.content.Intent(context, BitDriveWidget::class.java).apply {
                    action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                }
                val ids = AppWidgetManager.getInstance(context)
                    .getAppWidgetIds(ComponentName(context, BitDriveWidget::class.java))
                widgetIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                context.sendBroadcast(widgetIntent)
            } catch (_: Exception) {}
        }
    }
}
