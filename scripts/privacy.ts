import { notice, validNotice, canConnect, cloudUrl, cloudKey } from '../src/core/privacy';
const errors: string[] = [];
if (!validNotice(notice))
  errors.push(
    'Falta completar el aviso. Revisa responsable, domicilio, correo, URL HTTPS, base jurídica y conservación.',
  );
if ((cloudUrl || cloudKey || notice.transfer) && !canConnect)
  errors.push(
    'Nube incompleta. Comprueba la URL HTTPS, la clave publicable y la información de transferencias.',
  );
if (errors.length) {
  for (const message of errors) console.error(message);
  process.exitCode = 1;
} else
  console.log(
    'Configuración básica válida para ' +
      (canConnect ? 'nube opcional' : 'uso local') +
      '. Requiere revisión jurídica y operativa.',
  );
