@echo off
REM ============================================================
REM  BitDrive Dashboard v1.0.13 — Build & Install Script
REM  Ejecutar desde el directorio raíz del proyecto:
REM  D:\dev\bitdrive-dashboard
REM ============================================================

echo.
echo ========================================
echo  BitDrive Dashboard v1.0.13 Build Script
echo ========================================
echo.

cd /d D:\dev\bitdrive-dashboard

echo [1/4] Instalando dependencias (limpiando moti)...
call npm install
if errorlevel 1 ( echo ERROR en npm install & pause & exit /b 1 )

echo.
echo [2/4] Regenerando archivos nativos Android con nuevos permisos BLE...
call npx expo prebuild --platform android --clean
if errorlevel 1 ( echo ERROR en expo prebuild & pause & exit /b 1 )

echo.
echo [3/4] Compilando APK release...
cd android
call gradlew.bat assembleRelease
if errorlevel 1 ( echo ERROR en gradlew assembleRelease & pause & exit /b 1 )
cd ..

echo.
echo [4/4] Instalando APK en dispositivo conectado por ADB...
adb install -r "android\app\build\outputs\apk\release\app-release.apk"
if errorlevel 1 ( echo ERROR en adb install & pause & exit /b 1 )

echo.
echo ========================================
echo  BUILD E INSTALACION COMPLETADOS! 
echo  Version: 1.0.13 (versionCode 14)
echo ========================================
pause
