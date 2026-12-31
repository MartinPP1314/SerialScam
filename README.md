# SerialScan 2.0.0

Aplicación de inventario exclusiva para Android en español, con motor Rust, React Native y SQLite cifrada. Conserva la marca, el icono, el identificador de aplicación `cl.serialscan.mobile` y la base local de SerialScan 1.x. El nombre «SerialScam» del diagrama corresponde a este proyecto.

## Evaluación para Chile

Lee el [informe de privacidad y lanzamiento](docs/CHILE.md). Esta configuración es para pruebas locales con datos ficticios. Ejecuta `npm run check:privacy` antes de preparar una versión de distribución.

## Próxima actualización de Android

[SerialScan Next](docs/ANDROID_NEXT.md) usa una instalación de prueba independiente. Para compilarla en Windows usa `npm run android:next`. La versión estable conserva su identificador y numeración.

## Desarrollo en Android Studio

Consulta la [guía de Android Studio](docs/ANDROID_STUDIO.md). Abre la carpeta `android` y conserva las fuentes de la raíz. La variante `debug` se instala como **SerialScan Dev** con almacenamiento independiente.

## Instalación

Para evaluar en Android utiliza el APK de prueba descrito en [Instalación y compilación](docs/INSTALACION.md). Si ya usas la aplicación, genera una copia cifrada y conserva la clave antes de actualizar. **No desinstales ni borres el almacenamiento** para solucionar una incompatibilidad de firma. La versión de evaluación funciona localmente sin una cuenta.

No utilices Expo Go para esta aplicación.

## Documentación

- [Manual de uso](docs/USUARIO.md)
- [Instalación, actualización y compilación](docs/INSTALACION.md)
- [Arquitectura y cambios respecto de 1.0.1](docs/ARQUITECTURA.md)
- [Resultados, evidencia y tabla de aceptación](tests/RESULTADOS.md)
- [Protocolo para teléfonos físicos](tests/PRUEBAS.md) y [etiquetas de prueba](tests/etiquetas.html)

## Verificación reproducible

Con Rust estable, Node.js 24 y las herramientas de enlace de la plataforma ejecuta desde la raíz del proyecto

```sh
npm ci
cargo fmt --all -- --check
cargo check --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo build --release
npm run check
npm test
npm run bundle
```

`npm test` compila y carga la biblioteca Rust local mediante Koffi y utiliza SQLite de Node y PostgreSQL embebido. Los recursos de prueba se mantienen fuera del inventario de producción. Para regenerar el ZIP verificado usa `node scripts/package.cjs`.

## Nube opcional

En un proyecto nuevo aplica [001](supabase/migrations/001_serialscan.sql) y [002](supabase/migrations/002_serialscan.sql) en orden. Si el esquema 1 ya existe aplica únicamente 002 tras respaldar el servidor. Configura Auth por correo y el aviso, las transferencias, la URL HTTPS y la clave sb_publishable_ de [.env.example](.env.example) y recompila. Las sesiones del cliente se guardan en la base cifrada. El inventario se vincula a una cuenta. Consulta los detalles en [Arquitectura](docs/ARQUITECTURA.md).
