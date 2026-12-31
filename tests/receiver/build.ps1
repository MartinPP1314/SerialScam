# Utilizar únicamente en un emulador de pruebas con datos de prueba.
param([Parameter(Mandatory=$true)][string]$DebugStore)
$ErrorActionPreference='Stop'
if ($env:ANDROID_SERIAL -notmatch '^emulator-\d+$') {throw 'Selecciona un AVD'}
$tools="$env:ANDROID_HOME\build-tools\36.0.0"
$api="$env:ANDROID_HOME\platforms\android-36\android.jar"
$work=New-Item -ItemType Directory -Path "$env:TEMP\ss-receiver" -Force
javac -encoding UTF-8 -source 8 -target 8 -cp $api -d $work "$PSScriptRoot\Receiver.java"
& "$tools\d8.bat" --min-api 26 --lib $api --output $work "$work\cl\serialscan\testreceiver\Receiver.class"
& "$tools\aapt.exe" package -f -I $api -M "$PSScriptRoot\AndroidManifest.xml" -F "$work\base.apk"
Push-Location $work
try {
 & "$tools\aapt.exe" add base.apk classes.dex
 & "$tools\zipalign.exe" -f 4 base.apk aligned.apk
 & "$tools\apksigner.bat" sign --ks $DebugStore --ks-pass env:SS_TEST_STORE_PASSWORD --out receiver.apk aligned.apk
 & "$env:ANDROID_HOME\platform-tools\adb.exe" install -r receiver.apk
} finally { Pop-Location }
