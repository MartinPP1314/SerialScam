# SerialScan en Android Studio

El proyecto Android usa Gradle 8.14.6 y Android Gradle Plugin 8.12.0. La interfaz sigue en React Native y Expo. El motor Rust se compila automáticamente desde Gradle.

## Abrir y ejecutar

1. Conserva la carpeta completa. Si vienes del ZIP, descomprímelo en una ruta corta y ejecuta `npm ci` en la carpeta que contiene `package.json`.
2. En Android Studio usa **File → Open** y selecciona la carpeta **android** que contiene `settings.gradle`. Espera la sincronización de Gradle. Usa el wrapper incluido y un JDK compatible, por ejemplo JDK 21.
3. En una terminal, desde la raíz que contiene `package.json`, ejecuta `npm run metro`. Desde la terminal de la carpeta android puedes usar `npm --prefix .. run metro`. Mantén esa terminal abierta.
4. Selecciona **app**, variante **debug**, y un emulador x86_64 o un teléfono ARM con depuración USB autorizada. Para conectar un teléfono por USB ejecuta `adb reverse tcp:8081 tcp:8081`. Si hay varios dispositivos usa `adb -s SERIAL reverse tcp:8081 tcp:8081`.
5. Pulsa **Run ▶** o **Debug**. Comprueba que abre **SerialScan Dev**. Para probar el inventario usa datos y cuentas de prueba.

En Windows, **Android-Studio.cmd** abre el proyecto y ejecuta Metro. Si usas ese acceso, omite el inicio manual de Metro. El acceso busca el IDE en la ubicación predeterminada o en PATH. Para otra ubicación, añade una línea como `set "STUDIO_EXE=D:\Android Studio\bin\studio64.exe"` en `android\studio.local.cmd`. Cierra las instancias anteriores del IDE antes de usar el acceso si cambiaste las variables de entorno.

## Variantes

| Variante | Identificador | Inicio |
| --- | --- | --- |
| debug | cl.serialscan.mobile.debug | Metro, puerto 8081 |
| next | cl.serialscan.mobile.next | JavaScript incorporado, pruebas locales |
| release | cl.serialscan.mobile | JavaScript incorporado |

Para preparar la actualización mayor usa [SerialScan Next](ANDROID_NEXT.md).

La aplicación de desarrollo tiene su propia base local y el esquema `serialscan-dev`. Si utilizas la misma cuenta de Supabase en ambas variantes, podrían compartir los datos remotos. La versión de distribución mantiene su identificador y el esquema `serialscan`. Para firmarla sigue la [guía de instalación](INSTALACION.md).

## Preparación en otro equipo

- Instala Node.js 24, JDK 17 o 21 y Android Studio compatible con el plugin de Gradle del proyecto. Node debe estar en PATH al abrir el IDE.
- En SDK Manager instala Android SDK Platform 36, Platform Tools, Build Tools 35.0.0 y 36.0.0, CMake 3.22.1 y NDK 27.1.12297006 y 27.0.12077973.
- Instala Rust estable 1.98.1 o superior con Cargo y las herramientas C++ de Visual Studio en Windows. Ejecuta `rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android`.
- Deja que Android Studio genere `android/local.properties` con la ruta del SDK. Si usas un entorno Rust independiente, el módulo admite rutas locales para `SERIALSCAN_CARGO`, `RUSTC`, `CARGO_HOME` y `CARGO_TARGET_DIR` en ese archivo. Usa barras normales en las rutas.
- Como verificación, desde `android` ejecuta `.\gradlew.bat :app:assembleDebug`. Para un teléfono ARM64 puedes añadir `-PreactNativeArchitectures=arm64-v8a`. El APK queda en `app/build/outputs/apk/debug/`.

## Dónde editar

| Área | Carpeta desde la raíz |
| --- | --- |
| Pantallas, navegación y formularios | app/ |
| Componentes, datos y sincronización | src/ |
| Aplicación nativa, permisos y recursos | android/app/src/ |
| Módulos Kotlin de zoom y motor | modules/ |
| Lógica de inventario y exportaciones | engine/src/ |

Abre la raíz en tu editor de TypeScript para trabajar en las pantallas. Los cambios en Kotlin, Rust o el manifiesto requieren volver a compilar. Evita regenerar la carpeta android mediante `expo prebuild --clean`, porque contiene ajustes de compilación propios.
