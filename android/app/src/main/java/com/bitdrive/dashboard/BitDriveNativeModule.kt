package com.bitdrive.dashboard

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/**
 * Classic React Native module (registered through BitDrivePackage) bridging JS to:
 * - Background BLE foreground service
 * - Home screen widget data updates
 * - In-app APK installation
 *
 * It used to be an Expo Module, but nothing autolinked it, so JS silently fell back to
 * its no-op stub (installApk returned "NOOP"). A classic module registered in
 * BitDrivePackage is reachable through NativeModules.BitDriveNative.
 */
class BitDriveNativeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "BitDriveNative"

    @ReactMethod
    fun startBackgroundService() {
        try {
            BackgroundBleService.start(reactContext)
        } catch (e: Exception) {
            Log.w(TAG, "Could not start background service", e)
        }
    }

    @ReactMethod
    fun stopBackgroundService() {
        try {
            BackgroundBleService.stop(reactContext)
        } catch (e: Exception) {
            Log.w(TAG, "Could not stop background service", e)
        }
    }

    /** Writes telemetry to SharedPreferences for the widget and triggers a widget refresh. */
    @ReactMethod
    fun updateWidgetData(
        speed: String,
        speedUnit: String,
        voltage: String,
        batteryPct: String,
        tempFet: String,
        connected: Boolean,
    ) {
        try {
            WidgetDataManager.write(
                reactContext,
                WidgetDataManager.TelemetryData(
                    speed = speed,
                    speedUnit = speedUnit,
                    voltage = voltage,
                    batteryPct = batteryPct,
                    tempFet = tempFet,
                    connected = connected,
                ),
            )

            val widgetIntent = Intent(reactContext, BitDriveWidget::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
            }
            val ids = AppWidgetManager.getInstance(reactContext)
                .getAppWidgetIds(ComponentName(reactContext, BitDriveWidget::class.java))
            widgetIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            reactContext.sendBroadcast(widgetIntent)
        } catch (e: Exception) {
            Log.w(TAG, "Could not update widget data", e)
        }
    }

    /** Whether the app may install APKs ("install unknown apps" permission, Android 8+). */
    @ReactMethod
    fun canRequestPackageInstalls(promise: Promise) {
        try {
            val allowed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactContext.packageManager.canRequestPackageInstalls()
            } else {
                true
            }
            promise.resolve(allowed)
        } catch (e: Exception) {
            promise.reject("PERMISSION_CHECK_FAILED", e.message, e)
        }
    }

    /** Opens the system page where the user grants "install unknown apps" to BitDrive. */
    @ReactMethod
    fun openInstallPermissionSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        try {
            reactContext.startActivity(unknownSourcesSettingsIntent())
        } catch (e: Exception) {
            Log.w(TAG, "Could not open install permission settings", e)
        }
    }

    /**
     * Launches the Android package installer for a downloaded APK.
     * Resolves "INSTALL_LAUNCHED", or "PERMISSION_REQUIRED" after opening the settings
     * page when the "install unknown apps" permission is still missing.
     */
    @ReactMethod
    fun installApk(fileUri: String, promise: Promise) {
        try {
            val parsedUri = Uri.parse(fileUri)
            val file = if (parsedUri.scheme == "file") {
                File(parsedUri.path ?: "")
            } else {
                File(fileUri)
            }

            if (!file.exists()) {
                promise.reject("FILE_NOT_FOUND", "APK file not found at: ${file.absolutePath}")
                return
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !reactContext.packageManager.canRequestPackageInstalls()
            ) {
                reactContext.startActivity(unknownSourcesSettingsIntent())
                promise.resolve("PERMISSION_REQUIRED")
                return
            }

            val contentUri = FileProvider.getUriForFile(
                reactContext,
                "${reactContext.packageName}.FileSystemFileProvider",
                file,
            )

            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(contentUri, "application/vnd.android.package-archive")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION
            }

            reactContext.startActivity(installIntent)
            promise.resolve("INSTALL_LAUNCHED")
        } catch (e: Exception) {
            promise.reject("INSTALL_FAILED", e.message, e)
        }
    }

    private fun unknownSourcesSettingsIntent(): Intent =
        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
            data = Uri.parse("package:${reactContext.packageName}")
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }

    private companion object {
        const val TAG = "BitDriveNative"
    }
}
