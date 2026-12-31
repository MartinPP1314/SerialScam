# Arquitectura y análisis del cambio

## Punto de partida

El 29 de diciembre de 2026 se compararon 101 archivos del directorio extraído con las entradas correspondientes de BarraScam.zip mediante SHA-256. No se encontraron diferencias en esa selección. La raíz no era un repositorio Git. Antes de editar se generó y releyó un ZIP de 66 archivos de fuentes de la versión 1.0.1. Su SHA-256 es `A0F3F3C4EAF53ED42F2BC3EA67C46335543C4E806B4FD6742BFE9D78B6878C20`. El ZIP original se mantuvo intacto fuera de esta carpeta.

La línea base pasó TypeScript estricto y 24 pruebas de Node en 4,0 s. Cubría nueve familias de códigos, operaciones de SQLite, PostgreSQL con PGlite, exportaciones y zoom. El lanzador de pruebas necesitó acceso al perfil de Windows. No se recibió una base real de un teléfono, un servidor configurado ni credenciales de publicación.

| Parte revisada | Versión anterior y hallazgos | Cambio |
|---|---|---|
| Aplicación | Expo 55.0.32, React Native 0.83.10, React 19.2, Expo Router, TypeScript 5.9. Cuatro pestañas | Se mantienen navegación, aspecto, tema, icono, identificadores y diez categorías. Se añade Estadísticas, tres categorías y búsqueda |
| Cámara | expo-camera 55.0.23, CameraX, zoom Kotlin, lector JPEG en JS, nueve formatos | Validación asíncrona en Rust, rxing, ITF, linterna según hardware, modo continuo y protección contra doble toque |
| Inventario | Código y serie interna, sin campo de fabricante. Numeración local con UUID o por bloques PostgreSQL | UUID v4 y cálculo de la serie dentro de la transacción. Comprobación separada de identificadores únicos y de etiquetas compartidas |
| Base | expo-sqlite 55.0.20 con SQLCipher. Al iniciar se reescribía user_version=1 | Migraciones incrementales con verificación de cantidad y claves foráneas. Se rechazan versiones futuras |
| Historial | La búsqueda síncrona cargaba toda la lista | Consultas preparadas por Rust, carga asíncrona en páginas de 80, filtros, orden y selección |
| Informes | XLSX construido a mano, CSV y HTML generados en JS | rust_xlsxwriter, CSV con protección de fórmulas, HTML escapado para Expo Print y JSON restaurable |
| Nube | Cliente Supabase, PostgREST, Auth y migración SQL con RLS. Ningún servicio desplegado en las fuentes | Misma API y control de cuenta, revisión y respuesta en Rust, reintentos espaciados y restricción por fabricante y cuenta |
| Plataforma | Android generado, compilaciones release con firma debug por defecto | Gradle empaqueta Rust para cada ABI. Firma de prueba optativa. |

## Integración

Se aplicó la alternativa de módulos nativos indicada para React Native. Cambiar a una WebView de Tauri habría implicado sustituir la interfaz nativa, el control de cámara, el almacenamiento y los permisos. Flutter Rust Bridge y WebAssembly se descartaron al no existir un cliente Flutter o web. Se conservó Supabase para evitar introducir un segundo servidor y otro mecanismo de autenticación. No se ha creado un servicio Axum.

```mermaid
flowchart TD
  UI[React Native y Expo Router] --> Store[Store y estado de la aplicación]
  Cam[CameraX] --> UI
  Store --> Bridge[Expo Modules · Kotlin JNI]
  Bridge --> Core[Rust · serialscan]
  Core --> Logic[Validación, secuencias, imágenes, informes y conflictos]
  Core --> Plans[Migraciones y SQL con parámetros]
  Plans --> Store
  Store --> DB[Expo SQLite con SQLCipher]
  DB --> Queue[Filas pendientes]
  Queue --> Transport[Supabase Auth y PostgREST por HTTPS]
  Transport --> PG[PostgreSQL con RLS]
```

- **engine/src** contiene el motor puro y la frontera nativa. `lib.rs` despacha mensajes Serde. Kotlin usa JNI. Las pruebas de escritorio usan una interfaz C con préstamo de entrada y liberación explícita del resultado. Los fallos se convierten en errores en español sin registrar datos de inventario.
- **src/core/store.ts** ejecuta las instrucciones con parámetros del motor en la conexión de Expo. El motor decide la búsqueda de identidad, el formato, los identificadores, el avance condicional, la inserción, las consultas y los criterios de sincronización. TypeScript conserva la coordinación transaccional, los catálogos, las preferencias y el acceso a la sesión. No se abre una segunda conexión sin cifrar ni se entrega la clave al puente. Por eso el binario no integra rusqlite ni SQLx.
- **src/data** conserva el acceso nativo a archivos, fotos, cifrado, permisos, SecureStore y Supabase. La lectura en vivo se apoya en el detector nativo. Las fotografías sin resultado nativo se convierten a JPEG de hasta 1800 píxeles de lado y se decodifican con image y rxing. El escáner descarta fotogramas mientras procesa una lectura y desmonta CameraView al perder el foco o pasar a segundo plano.
- Las consultas largas, la decodificación de imágenes y la generación de informes se delegan a operaciones asíncronas. La transacción corta de alta es síncrona para evitar intercalación con la sincronización. La importación, la serialización JSON y parte de la validación continúan usando memoria y tiempo del hilo JS. Para estimaciones superiores a 24 MB se solicitan copias parciales. No se admite una importación de más de 32 MiB. En dispositivos con poca RAM debe medirse el rendimiento con fotos.
- **tests/engine.ts** carga la biblioteca nativa mediante Koffi solo en desarrollo. **tests/db.ts** sustituye el controlador del teléfono por SQLite de Node. El APK requiere el módulo nativo y SQLCipher al iniciar.

## Identidad, concurrencia y datos

La base mantiene el nombre `serialscan.db` y la referencia de clave `serialscan.db.key.v1`. La migración 002 agrega la serie opcional del fabricante sin inferirla de códigos comerciales. El índice por fabricante distingue unidades y conserva la reserva en papelera. Su comparación usa la normalización de mayúsculas de SQLite, limitada para algunos caracteres fuera de ASCII. El historial conserva el texto de las etiquetas y los ceros. No se ejecutan enlaces.

Una transacción consulta los posibles duplicados, lee el bloque y las preferencias, genera el UUID y la serie, verifica la actualización del correlativo e inserta la fila sin reemplazar un UUID existente. Un fallo revierte ambos cambios. Un registro local lleva un sufijo en base 36 con los 128 bits del UUID. La probabilidad de colisión de UUID aleatorios es muy baja. Las restricciones de la base son una segunda defensa. Se conserva el formato previo cuando hay reserva.

El servidor reserva bloques disjuntos de 1000. Las filas con cambios pendientes sobreviven a cierres de la aplicación. Las descargas avanzan el cursor por revisión en transacciones. Las respuestas con identidad incorrecta, estado sin confirmar o revisión no válida no cierran el envío. Ante una edición simultánea se guardan ambas versiones. Una colisión de serie de fabricante entre distintos UUID interrumpe la sincronización y señala qué registros revisar. Las etiquetas comerciales repetidas pueden corresponder a unidades distintas y por sí solas no autorizan eliminar o fusionar datos.

La app intenta sincronizar al guardar, al abrir, al recuperar la red y periódicamente mientras permanece activa. Los errores limitan los reintentos automáticos hasta un máximo de cinco minutos de espera. La actividad y el último error se muestran durante la sesión. La cola pendiente y los conflictos se guardan en disco. Sin servidor se muestra el estado local sin confirmar entregas.

## Referencias de implementación

El puente utiliza la [API de módulos Expo](https://docs.expo.dev/modules/module-api/). Se mantuvieron las versiones del SDK para [Camera](https://docs.expo.dev/versions/v55.0.0/sdk/camera/) y [SQLite con SQLCipher](https://docs.expo.dev/versions/v55.0.0/sdk/sqlite/). La compilación cruzada sigue los [destinos Android de Rust](https://doc.rust-lang.org/rustc/platform-support/android.html). Se eligieron las [funciones de decodificación de rxing](https://docs.rs/crate/rxing/0.9.4/features) sin lectores de URL ni codificadores de barras adicionales. Cargo.lock y package-lock.json fijan el conjunto de versiones.
