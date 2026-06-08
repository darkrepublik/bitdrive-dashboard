@echo off
REM ============================================================
REM  BitDrive Dashboard v1.0.15 — Build Script
REM  Ejecutar desde el directorio raíz del proyecto:
REM  D:\dev\bitdrive-dashboard
REM ============================================================

echo.
echo ========================================
echo  BitDrive Dashboard v1.0.15 Build Script
echo ========================================
echo.

cd /d D:\dev\bitdrive-dashboard

echo [1/4] Instalando dependencias...
call npm install
if errorlevel 1 ( echo ERROR en npm install & pause & exit /b 1 )

echo.
echo [2/4] Regenerando archivos nativos Android...
call npx expo prebuild --platform android --clean
if errorlevel 1 ( echo ERROR en expo prebuild & pause & exit /b 1 )

echo.
echo [3/4] Compilando AAB release (para Play Store)...
cd android
call gradlew.bat bundleRelease
if errorlevel 1 ( echo ERROR en gradlew bundleRelease & pause & exit /b 1 )
echo AAB generado en: android\app\build\outputs\bundle\release\app-release.aab
cd ..

echo.
echo [4/4] Instalando APK en dispositivo conectado por ADB...
REM Generamos APK separado para pruebas locales
cd android
call gradlew.bat assembleRelease
if errorlevel 1 ( echo ERROR en gradlew assembleRelease & pause & exit /b 1 )
cd ..
adb install -r "android\app\build\outputs\apk\release\app-release.apk"
if errorlevel 1 ( echo ADVERTENCIA: No se pudo instalar via ADB. Conecta el dispositivo. & pause )

echo.
echo ========================================
echo  BUILD COMPLETADO!
echo  Version: 1.0.15 (versionCode 16)
echo  AAB para Play Store: android\app\build\outputs\bundle\release\app-release.aab
echo ========================================
pause
