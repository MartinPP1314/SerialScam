# SerialScan Next · Preparación de la actualización Android

La primera compilación es **3.0.0-alpha.1** con código 4. Es una base de desarrollo con las funciones actuales de inventario. La versión estable sigue en 2.0.0 con código 3. La numeración de Next es provisional.

## Probar sin reemplazar el inventario

Usa `build/SerialScan-Next-3.0.0-alpha.1-4.apk` en un dispositivo de prueba. Su paquete es `cl.serialscan.mobile.next`, el esquema es `serialscan-next` y el nombre visible es **SerialScan Next**. No requiere Metro. Conserva el APK y su archivo SHA-256 juntos. El APK tiene firma de desarrollo. La nube está deshabilitada en esta variante incluso si existe una configuración de Supabase. Nunca incluyas secretos en variables públicas.

1. Comprueba en Configuración que aparece la versión de prueba. Empieza con datos ficticios. No importes una copia del negocio.
2. Crea un equipo de destino, registra un código sin serie del fabricante y comprueba la serie generada. Repite con serie de fabricante y confirma que detecta un duplicado.
3. Prueba la denegación de cámara, el ingreso manual, fotos opcionales, papelera y recuperación. Reinicia y verifica los datos.
4. Crea una copia cifrada de prueba y comprueba la restauración en otra instalación aislada. Anota discrepancias y tiempos. En las siguientes versiones de Next instala encima de esta variante con la misma firma y un código superior. Comprueba que mantiene el inventario de prueba.

## Preparar otra compilación

Usa la configuración de [Android Studio](ANDROID_STUDIO.md), JDK, SDK y Rust del proyecto. Define ANDROID_HOME en la terminal y usa Build Tools 36.0.0. Desde la raíz en Windows, con las dependencias instaladas, ejecuta

```powershell
npm run check
npm test
npm run android:next
```

El último comando compila las tres arquitecturas predeterminadas con Gradle y ejecuta `npm run verify:next`. Este comprueba firma, versión, paquete, etiqueta, esquema, permisos, alineación ZIP de 16 KB, bundle y bibliotecas del motor. Guarda APK y suma en build. La comprobación de alineación del ZIP no valida por sí sola las bibliotecas ELF ni reemplaza las pruebas en dispositivo. En Android Studio también puedes seleccionar la variante **next** y ejecutar la tarea `:app:assembleNext`.

Actualiza [android-next.json](../android-next.json) antes de distribuir otra alfa. Incrementa versionCode y usa una versión como 3.0.0-alpha.2. Archiva cada paquete antes de recompilar la misma versión. Para guardar las fuentes ejecuta `node scripts/package.cjs`. El ZIP no contiene dependencias instaladas, credenciales locales ni firma. Conserva la clave de desarrollo aparte si necesitas actualizar instalaciones de prueba.

## Proteger la compatibilidad

- Las variantes comparten el código fuente. Mantén los cambios experimentales separados mediante controles de variante y conserva una copia de las fuentes anteriores. Conserva también la carpeta android, que contiene las variantes nativas.
- Mantén las migraciones 001 y 002. Si cambia el esquema, agrega la siguiente migración en el motor y prueba bases antiguas y restauraciones. El número de versión de la aplicación y el de la base son independientes.
- En la revisión inicial pasaron TypeScript y 37 pruebas, incluida la reapertura de una base SQLite v2 con destino, imagen, serie del fabricante, preferencias y contador. No se ensayó una actualización sobre un teléfono real.
- Antes de reemplazar la aplicación principal, prepara una candidata **release** con el paquete original `cl.serialscan.mobile`, certificado compatible, versión aprobada y código superior al último publicado. Gradle local lee versión y código de app.json. Si usas EAS, revisa su numeración remota. No publiques el APK Next.
- Ensaya en un dispositivo aislado una actualización real sobre la versión anterior con datos ficticios y respaldo verificado. Comprueba apertura de SQLCipher, claves, destinos, series, fotos, papelera, preferencias y sincronización. Ensaya recuperación y reversión antes de liberar. La instalación paralela por sí sola no prueba esta migración.
- Cierra los bloqueos de [privacidad y seguridad](CHILE.md), repite la auditoría y comprueba los requisitos de publicación vigentes. No se ha realizado ninguna publicación.
