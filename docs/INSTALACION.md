# Instalación y compilación

## Actualizar una instalación existente

1. En la versión anterior entra a **Ajustes → Crear copia cifrada**. Guarda el archivo y su clave en lugares distintos. Si utilizas Supabase comprueba los pendientes y respalda el servidor.
2. Verifica que la aplicación instalada y la actualización tengan el mismo identificador y certificado. El código de versión Android es 3. El APK de evaluación usa la firma de desarrollo del proyecto original. Si la firma es distinta, genera una compilación con la clave correcta. No desinstales para forzar la actualización.
3. En Android abre el APK desde el administrador de archivos o usa `adb install -r SerialScan-2.0.0-prueba.apk`. El AAB sirve como entrada para distribución y requiere firma de subida. El APK de desarrollo no es un artefacto para las tiendas.
4. Abre el inventario. Compara total, papelera, series, fotos, destinos y una muestra de códigos con la copia anterior. La migración se ejecuta al abrir. Si falla, conserva los datos y vuelve a intentar con espacio libre y el dispositivo desbloqueado. Para volver a una versión antigua conserva su respaldo previo. No abras una base v2 con el binario 1.x.

## Herramientas

Se usaron Node.js 24.16, npm 11.6, Rust estable 1.98.1 y Windows con MSVC. En Windows instala las herramientas de C++ de Visual Studio con Windows SDK. Reserva espacio para Gradle, el NDK y Cargo. Los valores de `CARGO_TARGET_DIR`, `GRADLE_USER_HOME` y los directorios temporales pueden apuntar a un disco de trabajo con más capacidad. Utiliza una ruta corta. Ejecuta los siguientes comandos en la raíz de las fuentes.

```sh
rustup toolchain install stable --profile minimal --component clippy,rustfmt
rustup default stable
npm ci
npm run check
npm test
```

## Android

Instala JDK 17 o 21 compatible con Gradle, SDK Platform 36, platform-tools, Build Tools 35 y 36, CMake 3.22.1, NDK 27.1.12297006 y 27.0.12077973. La máquina de verificación usó JDK 22. Gradle utiliza el wrapper 8.14.6 del proyecto. Configura `JAVA_HOME` y `ANDROID_HOME`. Para las tres arquitecturas de evaluación en Windows

```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
$env:NODE_ENV = 'production'
Set-Location android
.\gradlew.bat :app:assembleRelease -PserialscanPreview=true "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64" --max-workers=3
.\gradlew.bat :app:bundleRelease "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64" --max-workers=3
```

En Linux usa `chmod +x android/gradlew` y `./gradlew` dentro de android. Por defecto se generan ARM64, ARM de 32 bits y x86_64. Para desarrollo con Metro usa `npm run android` con el emulador o un teléfono conectado. Gradle compila Rust directamente con Clang del NDK e incluye las bibliotecas en el paquete.

Los resultados quedan en `android/app/build/outputs/apk/release/` y `android/app/build/outputs/bundle/release/`. Con `serialscanPreview=true` se usa el almacén de prueba local. El ZIP de fuentes no incluye una clave. En otro equipo Android Gradle puede crear un certificado de desarrollo distinto en el perfil local. Conserva el certificado de la instalación original para las actualizaciones.

Para publicar, compila sin la propiedad de prueba y utiliza el flujo de firma de Android Studio con la clave de subida del propietario o firma el AAB con `jarsigner` desde un entorno seguro. Verifica el certificado, prueba la pista interna y resuelve las observaciones de aceptación antes de publicar. No incluyas la clave en el repositorio.

Los perfiles de EAS heredados necesitan un entorno de construcción con Rust y los targets antes del paso nativo. Para la compilación local utiliza la carpeta android suministrada. Regenerarla con prebuild puede sustituir los cambios de Gradle y la configuración de firma.

## Configurar el servidor

La aplicación se puede instalar sin servidor. Si se utiliza Supabase, haz una copia de PostgreSQL, aplica las migraciones indicadas en el README y configura las variables de entorno públicas antes de construir el paquete. Completa el aviso y los datos de transferencia según [la guía de Chile](CHILE.md). Solo se admite una URL HTTPS de proyecto y una clave sb_publishable_. Nunca uses la clave de servicio o credenciales privadas en EXPO_PUBLIC. El alta de cuenta, la comprobación de correo y el inicio de sesión se hacen desde **Configuración → Sincronización**. Usa la misma cuenta en los teléfonos del inventario.
