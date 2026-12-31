# Cómo utilizar SerialScan

## Registrar un equipo

1. Pulsa **Escanear** y busca el tipo o prefijo. El último tipo elegido aparece primero. Desde **Marca, modelo, serie y destino** puedes agregar detalles antes de leer la etiqueta. Deja vacía la serie del fabricante si no figura en el equipo.
2. Selecciona el tipo. Acepta el permiso para usar la cámara trasera. Si lo rechazas siguen disponibles **Manual** y **Galería**. Si el sistema ya no permite preguntar, utiliza **Abrir ajustes**.
3. Centra una sola etiqueta. Espera la lectura automática, toma una foto o elige una imagen. Pellizca o usa la barra de zoom. La linterna se muestra cuando la cámara informa que dispone de ella. En una lectura incompleta vuelve a encuadrar, mejora la iluminación o escribe el código.
4. Si desactivaste el guardado automático, confirma la lectura. Tras guardar verás la serie interna, la etiqueta original, la fecha y el estado. El QR generado representa la serie interna. Las acciones de compartir se ejecutan solo al pulsarlas. WhatsApp requiere que esté instalado. La app no abre enlaces de los códigos.
5. Pulsa **Escanear otro dispositivo** para continuar con el mismo tipo. En **Escaneo continuo** la cámara permanece abierta y muestra el número de altas y la última serie. Cambia de etiqueta. Para una segunda unidad idéntica pulsa **Repetir etiqueta**. Se conservan los datos comunes y se limpia la serie del fabricante entre unidades.

## Duplicados y numeración

Cuando se repite un código puedes revisar, copiar o editar el registro. Elige **Registrar otra unidad** únicamente para equipos diferentes que comparten una etiqueta de producto. Especifica la serie del fabricante si la conoces. Si coincide la serie del fabricante, el UUID o la serie interna, revisa el original y la papelera. Esos identificadores quedan reservados.

En **Configuración → Números de serie** usa P para el prefijo de la categoría, Y para el año y N para el correlativo. Ejemplos válidos son `P-Y-N` y `Y.N_P`. El prefijo opcional de empresa se antepone. El año vacío usa la fecha del teléfono. El primer número local funciona como mínimo. Los bloques remotos tienen su propia secuencia. Las series anteriores conservan su formato. Sin bloque reservado se añade un sufijo largo que distingue altas creadas sin conexión.

## Consultar y editar

- **Historial** permite buscar serie interna, serie del fabricante, código, tipo, marca, modelo, UUID o destino. Usa los filtros de fechas, categoría, estado y orden. Pulsa un registro para editar sus detalles. El código, tipo, UUID y serie interna identifican el alta original.
- **Eliminar** y **Deshacer** solicitan confirmación. Abre la papelera desde Historial, selecciona el registro y pulsa **Recuperar registro** para restaurarlo.
- **Estadísticas** muestra altas activas y pendientes. Pulsa una barra para filtrar por categoría. Pulsa el calendario para ajustar las fechas. Los intentos de duplicación se contabilizan en este teléfono desde la versión 2.
- En **Configuración → Administrar dispositivos** puedes crear, buscar, editar o desactivar categorías y destinos. La desactivación conserva el historial. En preferencias se configuran tema, sonido, vibración, guardado y fotografías.

## Exportaciones y copias

En Historial filtra la lista o pulsa **Seleccionar**, marca uno o varios registros y utiliza la flecha de descarga. Sin selección se incluye toda la vista filtrada, también las páginas aún no visibles. Excel guarda los códigos como texto. En CSV importa las columnas de identificadores como texto. PDF es para lectura. JSON incluye fotografías de los registros elegidos y también las preferencias y catálogos. Todos esos archivos se comparten sin cifrado.

**Crear copia cifrada** incluye el inventario y la papelera. Conserva la clave de 64 caracteres separada del archivo. Al restaurar una copia cifrada pega la clave. Para JSON deja el campo vacío. La restauración añade UUID ausentes, actualiza categorías predeterminadas sin editar y aplica las preferencias salvo el guardado de fotografías y la sincronización automática. No se importan sesiones ni bloques de numeración. Si la copia está vinculada, inicia sesión en su cuenta primero. Para copias con muchas fotos se recomienda exportar por intervalos pequeños.

## Privacidad y derechos

Al abrir por primera vez o cambiar el aviso, léelo y pulsa **Continuar**. Puedes volver a leerlo en **Configuración → Privacidad y derechos**. Si el aviso es provisional, usa datos ficticios. Con el contacto configurado, elige un derecho para preparar un correo, completa los datos y envíalo desde tu aplicación de correo. La solicitud no se envía automáticamente.

En **Historial → Papelera** abre un registro local sin vincular y selecciona **Eliminar definitivamente** para borrar esa fila y su fotografía. Revisa antes si debes conservarla. Se mantienen los contadores, catálogos y archivos externos. En inventarios vinculados coordina la supresión con el responsable en todos los dispositivos, servidor y respaldos.

## Sincronización

Sin una cuenta configurada los datos permanecen en el dispositivo. Si está disponible, elige **Activar nube en este teléfono**, inicia sesión y pulsa **Sincronizar ahora**. Solo con sincronización automática activada se hacen envíos periódicos, al recuperar conexión, abrir la aplicación o realizar cambios. **Desactivar nube** quita la sesión de este dispositivo y detiene nuevos envíos. No borra datos remotos ni desvincula el inventario. Si falla, el cambio pendiente permanece local. Ante ediciones incompatibles selecciona qué versión conservar. Si dos teléfonos utilizaron la misma serie del fabricante en registros distintos, compara las series internas indicadas en el aviso y corrige el dato antes de sincronizar de nuevo.
