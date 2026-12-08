@echo off
echo ========================================================
echo Cleaning React Native Android and Metro Cache
echo ========================================================

cd /d "%~dp0..\android"
call gradlew.bat clean
cd /d "%~dp0.."

echo Clearing Metro bundler cache...
rd /s /q "%TEMP%\metro-*" 2>nul
rd /s /q "%TEMP%\haste-map-*" 2>nul

echo Build cache cleaned successfully!
