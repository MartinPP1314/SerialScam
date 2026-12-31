# Verificación de SerialScan 1.0.0

## Ejecuciones completadas

* TypeScript con modo estricto y comprobación de símbolos sin utilizar.
* 19 pruebas automatizadas. La prueba de cada simbología convierte una etiqueta generada con bwip-js en un JPEG y decodifica sus píxeles. Se cubrieron CODE 128, CODE 39, EAN-13, EAN-8, UPC-A, UPC-E, QR, Data Matrix y PDF417. También hay una regresión específica para los identificadores numéricos de ML Kit en galería.
* SQLite en Node, tanto en memoria como en disco, con reapertura, reserva y agotamiento, 400 altas sin rangos en dos bases, año nuevo, duplicados, rollback, filtros, edición, restauración, papelera y formatos de exportación.
* Migración SQL en PostgreSQL embebido mediante PGlite con cuentas y contexto de autenticación de prueba. Se ejecutó la lógica de sincronización con dos clientes SQLite, dos bloques independientes, una respuesta perdida, conflictos de edición, baja lógica y restricciones de acceso. Este ensayo usa un adaptador SQL local. No establece una conexión con un servicio Supabase alojado.
* Paquete Hermes de Android. Se compiló el APK nativo de prueba en modo release con firma de desarrollo, verificada con apksigner. El APK incluye ARM64 y x86-64 y funciona sin Metro.
* Android 14 en emulador aislado. Se comprobó apertura con inventario vacío, permiso al elegir categoría, denegación, ingreso manual, aceptación, vista previa virtual y zoom. Se cerró la aplicación a la fuerza, se volvió a abrir y se comprobó la persistencia. Se decodificó el QR resultante y se cotejó con la serie. La galería reconoció 000123456789, mostró la advertencia correcta y permitió registrar otra unidad con distinta serie. El historial mostró ambas filas. Se activó el modo oscuro y el selector de Android recibió archivos .pdf, .xlsx, .csv y .ssbackup. No se transmitieron archivos a terceros.

## Pendiente antes de publicar

* Validar con teléfonos físicos los pasos de [PRUEBAS.md](PRUEBAS.md), incluidas fotografías de etiquetas reales, enfoque, flash, sonido, vibración, permisos y recuperación de copias entre instalaciones. El emulador no sustituye la cámara física.
* Configurar una instancia de Supabase para verificar Auth, PostgREST, RLS y reconexión en dos teléfonos. La versión de prueba entregada funciona localmente sin credenciales.
* Generar y firmar la distribución de producción con las cuentas del titular. No se realizó una publicación.
* Revisar las dependencias antes de publicar. La auditoría de npm durante la instalación notificó 16 avisos, 8 de severidad alta y 8 moderada, incluidos paquetes transitivos de Expo CLI, Expo Router y procesamiento SVG. No se forzaron actualizaciones mayores incompatibles con el SDK. Repetir `npm audit` y las pruebas al actualizar el SDK.
