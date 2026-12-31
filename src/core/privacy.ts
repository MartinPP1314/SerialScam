export const notice = {
  version: process.env.EXPO_PUBLIC_PRIVACY_VERSION?.trim() || '2026-12-31.1',
  representative: 'Vision-Shan',
  controller: process.env.EXPO_PUBLIC_PRIVACY_CONTROLLER?.trim(),
  address: process.env.EXPO_PUBLIC_PRIVACY_ADDRESS?.trim(),
  email: process.env.EXPO_PUBLIC_PRIVACY_EMAIL?.trim(),
  policy: process.env.EXPO_PUBLIC_PRIVACY_URL?.trim(),
  basis: process.env.EXPO_PUBLIC_PRIVACY_BASIS?.trim(),
  retention: process.env.EXPO_PUBLIC_PRIVACY_RETENTION?.trim(),
  transfer: process.env.EXPO_PUBLIC_PRIVACY_TRANSFER?.trim(),
};
export function validNotice(n: typeof notice) {
  return !!(
    n.controller &&
    n.address &&
    n.basis &&
    n.retention &&
    n.email &&
    /^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$/.test(n.email) &&
    n.policy &&
    /^https:\/\/[a-z0-9.-]+[.][a-z]{2,}(?:\/[^\s]*)?$/i.test(n.policy)
  );
}
export const cloudUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
export const cloudKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
export function validCloud(url?: string, key?: string) {
  return !!(
    url &&
    /^https:\/\/[a-z0-9-]+(?:[.][a-z0-9-]+)+\/?$/i.test(url) &&
    key &&
    /^sb_publishable_[a-zA-Z0-9_-]{16,}$/.test(key)
  );
}
export const canConnect = validNotice(notice) && !!notice.transfer && validCloud(cloudUrl, cloudKey);
export const noticeId = JSON.stringify([notice, cloudUrl]);
export const rights = [
  'Acceso',
  'Rectificación',
  'Supresión',
  'Oposición',
  'Portabilidad',
  'Bloqueo temporal',
  'Retiro del consentimiento',
  'Eliminación de cuenta y datos',
];
export function requestUrl(right: string, n = notice) {
  if (!validNotice(n) || !rights.includes(right)) return null;
  const body = [
    'Solicito ejercer el siguiente derecho en SerialScan: ' + right + '.',
    'Nombre del titular: ',
    'Medio para recibir la respuesta: ',
    'Datos o registros involucrados: ',
    'Detalle y fundamento de la solicitud: ',
    'Solicito acuse de recibo e instrucciones para acreditar mi identidad por un medio seguro.',
  ].join('\n');
  return (
    'mailto:' +
    n.email +
    '?subject=' +
    encodeURIComponent('SerialScan · ' + right) +
    '&body=' +
    encodeURIComponent(body)
  );
}
