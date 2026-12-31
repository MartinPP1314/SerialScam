# SerialScan 2.0.0 · Evaluación de lanzamiento en Chile

**Decisión técnica del 31 de diciembre de 2026 — Postergar la publicación.** Se puede evaluar en Android con datos ficticios. Este registro aplica la guía de lanzamiento al producto. La aprobación jurídica, el titular de la operación, el responsable de seguridad y la firma de liberación siguen pendientes.

## Alcance y configuración

El flujo registra códigos de barras, genera series internas cuando falten y asocia un equipo de destino. Vision-Shan es el representante informado por el proyecto. Verificar su individualización y facultades. Determinar por contrato quién decide los fines y medios del tratamiento y qué proveedores operan por cuenta de esa entidad. Un activo puede asociarse a una persona mediante el registro de asignación, una etiqueta, una foto o una nota.

Completar el [borrador de política pública](POLITICA_PRIVACIDAD.md) y verificarlo antes de alojarlo. Copiar las claves de [.env.example](../.env.example) a la configuración del entorno de compilación. Son públicas. Nunca incorporar contraseñas, llaves privadas ni claves de servicio. Ejecutar `npm run check:privacy` con el entorno de destino y recompilar. El control valida presencia y formatos básicos. Comprobar también el contenido, la URL y la recepción efectiva del correo.

| Sufijo de EXPO_PUBLIC_PRIVACY_ | Contenido que debe aprobar el responsable |
| --- | --- |
| VERSION | Fecha y revisión de la política. Cambiar cuando se modifique su contenido. |
| CONTROLLER y ADDRESS | Nombre o razón social y domicilio postal. |
| EMAIL y URL | Buzón atendido y política pública accesible por HTTPS. |
| BASIS | Base jurídica específica para cada finalidad, incluida la cuenta y las fotos cuando procedan. |
| RETENTION | Plazo o criterio por categoría, inicio del cómputo, revisión y destino de copias. |
| TRANSFER | Si usa nube, proveedor, destinos, países, finalidad, garantías y transferencias posteriores. |

Para uso exclusivamente local dejar vacíos TRANSFER y las dos claves de Supabase. Para nube aplicar las migraciones de la [instalación](INSTALACION.md), revisar contratos y subencargados, región real y base de las transferencias. Configurar URL HTTPS de proyecto y clave publicable moderna. Conservar acceso a la cuenta original para restaurar copias vinculadas. Actualizar primero un teléfono de prueba. Al actualizar se apagan inicialmente fotos y sincronización automática. Un aviso cambiado exige volver a habilitar la nube. El botón Continuar registra localmente la versión mostrada. No acredita consentimiento. Si se depende del consentimiento debe implementarse y probarse su obtención específica y su retiro antes del tratamiento.

## Datos y derechos

Aplicar la [Ley 19.628 modificada por la Ley 21.719](https://www.bcn.cl/leychile/navegar?f=2026-12-01&i=1209272), en particular los artículos 4 a 11, 14 ter a 14 septies y las reglas de transferencias. Publicar la política con versión, responsable, representante, contacto, encargado de prevención si existe, categorías, fuentes, finalidades, bases, destinatarios, medidas, plazos, transferencias, derechos, reclamación y decisiones automatizadas. Verificar los requisitos concretos del artículo 14 ter antes de distribuir.

| Datos y origen | Finalidad y acceso | Conservación y control |
| --- | --- | --- |
| Código, serie, UUID, destino, estado, fechas y notas ingresados o generados | Inventario y consulta por operador del teléfono desbloqueado y dispositivos de la misma cuenta | Revisar vigencia de activos y papelera. El borrado local se limita a registros sin vincular. |
| Fotos de cámara o galería | Lectura, evidencia opcional y sincronización si se solicita | Guardado desactivado inicialmente. Revisar cachés, originales de galería y respaldos por separado. |
| Correo, identificador, sesión y metadatos técnicos de conexión | Autenticación por Supabase y sincronización opcional | Sesión local en SQLCipher. Revisar vida de tokens, registros de proveedor y cierre de cuenta. |
| Archivos compartidos y copias | Entrega y recuperación por destinatarios autorizados | Exportaciones legibles, incluida caché de uso compartido. Custodiar copias cifradas y clave separada. Aplicar calendario de borrado a caché, destinos y respaldos. |

No hay purga programada ni control individual dentro de una misma cuenta. Usar dispositivos con bloqueo y cuentas separadas para inventarios independientes. No compartir credenciales entre personas. Si se requieren varios operadores con permisos distintos, implementar identidades individuales, roles y auditoría antes del uso. No hay módulo escolar. Antes de cualquier uso con menores, datos sensibles o seguimiento de personas, evaluar reglas especiales, autorización, separación de accesos y evaluación de impacto previa cuando corresponda por alto riesgo.

### Protocolo de atención

1. Recibir por el canal publicado, acusar recibo, registrar folio, fecha, derecho y vencimiento en un expediente restringido. Verificar identidad y representación de forma proporcional. La app prepara un correo que el titular debe enviar.
2. Localizar datos en todos los teléfonos, inventarios, cuentas, copias y proveedores. Ante petición fundada de bloqueo temporal ligada a rectificación, supresión u oposición, suspender el tratamiento afectado mientras se resuelve y contestar en dos días hábiles. Si se rechaza, fundar y comunicar a la Agencia según artículo 11.
3. Entregar solo los datos de la persona por un medio seguro. Revisar y separar información de terceros, categorías y destinos antes de usar JSON. Corregir y comunicar a destinatarios pertinentes. Para suprimir, verificar deberes de conservación, detener réplicas, coordinar el borrado en servidor, cuenta y terminales y evitar reintroducción al restaurar. Validar con una consulta posterior. La papelera y cerrar sesión conservan datos. Probar este procedimiento antes de habilitar nube real.
4. Responder por escrito dentro de 30 días corridos, con una única prórroga de hasta 30 días corridos cuando proceda. Documentar envío, contenido y fecha. Fundar denegaciones e informar la reclamación ante la Agencia en 30 días hábiles. Registrar cierre y eliminar evidencias al vencer su plazo.

## Incidentes y continuidad

- Designar titular y suplente con canal operativo. Al detectar un evento registrar hora de conocimiento, alcance, sistemas, personas y medidas. Aislar dispositivos, detener sincronización, revocar sesiones comprometidas, preservar evidencia restringida y avisar al responsable. No incluir datos personales innecesarios, códigos, imágenes ni credenciales en alertas.
- Ley 19.628, art. 14 sexies. Evaluar riesgo para los derechos de titulares y documentar la decisión. Si hay riesgo razonable, reportar a la Agencia sin dilación indebida. Verificar los supuestos de comunicación a afectados, incluidos datos sensibles, de menores de 14 años y relativos a obligaciones económicas. Registrar comunicaciones y mitigación.
- [Ley 21.663, artículos 4 a 9 y 27](https://www.bcn.cl/leychile/navegar?idNorma=1202434). Evaluar por entidad la prestación de servicios esenciales, incluidos digitales y TI gestionados, y una eventual calificación como operador de importancia vital. Documentar resultado y obligaciones adicionales. Si corresponde y el incidente puede tener efectos significativos, alertar al CSIRT Nacional cuanto antes, máximo 3 horas desde conocimiento. Actualizar en 72 horas o 24 horas si un operador de importancia vital ve afectada la prestación esencial. Informe final dentro de 15 días corridos desde la alerta. Si continúa, informar estado y remitir cierre dentro de 15 días corridos desde la gestión del incidente. Revisar reglas sectoriales y canales vigentes. Los reportes son independientes.
- Para recuperar, aislar un dispositivo, verificar firma y copia anterior, restaurar con clave custodiada, cotejar totales, series, fotos, destinos y supresiones. Medir tiempo y pérdida frente a objetivos acordados. Para reversión usar una compilación compatible firmada y una copia previa del esquema correspondiente. Ensayar sin sobrescribir el único inventario. Reanudar sincronización solo tras verificar consistencia. Registrar causa, correcciones y nueva prueba.

## Evidencia de esta revisión

| Control de la guía | Resultado y pendiente |
| --- | --- |
| ISO/IEC 25010:2023, calidad | TypeScript y 36 pruebas aprobadas en Windows. 10.000 altas SQLite en 8,65 s y diez búsquedas entre 22,4 y 29,9 ms. Definir carga y metas en dispositivos admitidos. Probar con usuarios, TalkBack, texto ampliado, permiso denegado, ingreso manual, cámara y galería. |
| Integridad y aislamiento | Dos clientes, conflictos, respuesta perdida, numeración y RLS en PostgreSQL embebido. Probar cuentas independientes contra el entorno alojado. |
| ISO/IEC 27001:2022, seguridad | HTTPS para Supabase y bloqueo de tráfico claro en manifiesto principal. Verificar TLS 1.2 seguro o 1.3, certificados y MFA administrativo en operación. Autenticación delegada, sin tabla local de contraseñas. Revisar hash, límites de intentos y recuperación en proveedor. |
| ISO/IEC 27701:2025, privacidad | Aviso, configuración, solicitudes, opciones de nube y borrado local. Faltan datos del responsable, contratos, plazos, revisión del riesgo y simulacro de derechos. |
| OWASP MASVS y ASVS | Revisar cliente Android y servicios con listas de verificación y evidencia. Auditoría npm de producción con 7 alertas altas y 16 moderadas. Altas en @expo/cli, css-select, decode-uri-component, domutils, expo-router, query-string y zod anidado. Incluyen dependencias indirectas. La corrección compatible no las resolvió. Separar herramientas de código distribuido, actualizar en conjunto y repetir pruebas y auditoría antes de liberar. |
| Recuperación y operación | Restauración lógica, migración y rollback de transacción probados. Pendientes restauración cifrada Android y servidor, reversión de versión, monitorización, prueba de alertas, inspección de registros y plazos de recuperación. |

Reproducir con `npm run check`, `npm test`, `npm run bundle`, `npm run check:privacy` y `npm audit --omit=dev --audit-level=high`. Conservar informes, versión, firma, incidencias, riesgo residual y responsable que lo acepta. Repetir tras cada corrección. Las referencias ISO y OWASP orientan la revisión. No se ha obtenido certificación ni se ha autorizado distribución.

## APK de evaluación

Archivo local `build/SerialScan-2.0.0-Chile-prueba.apk`, paquete `cl.serialscan.mobile`. Compilación Gradle assembleRelease con serialscanPreview y firma de desarrollo verificada con apksigner v2. SHA-256 `275E2C329870DAA961494E6F84F5112EF933B131D54B435BC30AA7051FCEB483`. AAPT confirmó allowBackup y usesCleartextTraffic desactivados y ausencia de permisos de grabación de audio y acceso amplio a archivos y galería. No se instaló en un teléfono. Probar en un dispositivo aislado con inventario ficticio. No sustituir una instalación con datos reales sin verificar firma y respaldo.
