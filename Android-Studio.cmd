@echo off
setlocal
cd /d "%~dp0"
if exist "android\studio.local.cmd" call "android\studio.local.cmd"
if defined ANDROID_HOME set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
if not exist "node_modules\.bin\expo.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto fail
)
if not defined STUDIO_EXE set "STUDIO_EXE=%ProgramFiles%\Android\Android Studio\bin\studio64.exe"
if not exist "%STUDIO_EXE%" (
  for %%G in (studio64.exe) do if not "%%~$PATH:G"=="" set "STUDIO_EXE=%%~$PATH:G"
)
if not exist "%STUDIO_EXE%" (
  echo No se encuentra Android Studio. Revisa docs\ANDROID_STUDIO.md
  echo Abre la carpeta "%CD%\android" desde el IDE.
  goto fail
)
start "" "%STUDIO_EXE%" "%CD%\android"
call npm.cmd run metro
if errorlevel 1 goto fail
exit /b 0
:fail
pause
exit /b 1
