package com.bitdrive.dashboard

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/**
 * Home screen widget showing live VESC telemetry: speed, battery, temperature.
 * Reads data from SharedPreferences (written by React Native store).
 */
class BitDriveWidget : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (widgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, widgetId)
        }
    }

    companion object {
        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, widgetId: Int) {
            val data = WidgetDataManager.read(context)

            val views = RemoteViews(context.packageName, R.layout.bitdrive_widget)

            // Speed
            views.setTextViewText(R.id.widget_speed, data.speed)
            views.setTextViewText(R.id.widget_speed_unit, data.speedUnit)

            // Battery
            views.setTextViewText(R.id.widget_voltage, if (data.connected) "${data.voltage}V" else "--")
            views.setTextViewText(R.id.widget_battery_pct, if (data.connected) "${data.batteryPct}%" else "--%")

            // Temperature
            views.setTextViewText(R.id.widget_temp, if (data.connected) "${data.tempFet}°" else "--")

            // Tap to open app
            val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (intent != null) {
                val pendingIntent = PendingIntent.getActivity(
                    context,
                    widgetId,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_speed, pendingIntent)
            }

            appWidgetManager.updateAppWidget(widgetId, views)
        }
    }
}
