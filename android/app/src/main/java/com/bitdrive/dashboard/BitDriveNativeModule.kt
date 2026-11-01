package com.bitdrive.dashboard

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/**
 * Native module bridging React Native ↔ Android native features:
 * - Background BLE foreground service
 * - Home screen widget data updates
 * - In-app APK installation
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
                val widgetIntent = Intent(context, BitDriveWidget::class.java).apply {
                    action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                }
                val ids = AppWidgetManager.getInstance(context)
                    .getAppWidgetIds(ComponentName(context, BitDriveWidget::class.java))
                widgetIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                context.sendBroadcast(widgetIntent)
            } catch (_: Exception) {}
        }

        // Check if app has permission to install unknown APK packages
        Function("canRequestPackageInstalls") {
            val context = appContext.reactContext ?: return@Function true
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.packageManager.canRequestPackageInstalls()
            } else {
                true
            }
        }

        // Open system settings page to grant install unknown apps permission
        Function("openInstallPermissionSettings") {
            val context = appContext.reactContext ?: return@Function false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                    data = Uri.parse("package:${context.packageName}")
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                context.startActivity(intent)
                true
            } else {
                false
            }
        }

        // Trigger Android package installer for a local APK file
        AsyncFunction("installApk") { fileUri: String, promise: Promise ->
            val context = appContext.reactContext
            if (context == null) {
                promise.reject("NO_CONTEXT", "No React context available", null)
                return@AsyncFunction
            }

            try {
                val parsedUri = Uri.parse(fileUri)
                val file = if (parsedUri.scheme == "file") {
                    File(parsedUri.path ?: "")
                } else {
                    File(fileUri)
                }

                if (!file.exists()) {
                    promise.reject("FILE_NOT_FOUND", "APK file not found at: ${file.absolutePath}", null)
                    return@AsyncFunction
                }

                // If on Android 8.0+ and permission is not granted yet, open settings and notify
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
                    val settingsIntent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                        data = Uri.parse("package:${context.packageName}")
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }
                    context.startActivity(settingsIntent)
                    promise.resolve("PERMISSION_REQUIRED")
                    return@AsyncFunction
                }

                val contentUri = FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.FileSystemFileProvider",
                    file
                )

                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(contentUri, "application/vnd.android.package-archive")
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION
                }

                context.startActivity(installIntent)
                promise.resolve("INSTALL_LAUNCHED")
            } catch (e: Exception) {
                promise.reject("INSTALL_FAILED", e.message, e)
            }
        }
    }
}
