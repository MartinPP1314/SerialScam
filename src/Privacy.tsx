import React from 'react';
import { Linking } from 'react-native';
import { Btn, Card, Screen, T, Muted } from './ui';
import { attempt } from './state';
import { notice, validNotice, rights, requestUrl } from './core/privacy';
import { InputError } from './core/model';
function open(url: string) {
  void attempt(async () => {
    try {
      await Linking.openURL(url);
    } catch {
      throw new InputError('No se pudo abrir la aplicación externa. Usa los datos de contacto del aviso.');
    }
  });
}
export function Privacy({ onContinue }: { onContinue?: () => void }) {
  const ready = validNotice(notice);
  return (
    <Screen title="Privacidad y derechos" back={!onContinue}>
      <Card>
        <T bold size={19}>
          Tu inventario en SerialScan
        </T>
        <Muted>
          Aviso {notice.version} · Representante informado por el proyecto: {notice.representative}
        </Muted>
        <T>
          Registra códigos de barras, genera series cuando falten y asocia cada código al dispositivo de
          destino. Usa identificadores de equipo. Evita nombres, RUT, datos sensibles, datos de menores y
          fotos de personas o documentos.
        </T>
        <T>
          La cámara o una imagen permiten leer códigos. También puedes escribirlos. Guardar fotografías es
          opcional. Los registros, fechas, notas, categorías y destinos se guardan en una base cifrada. Quien
          acceda al teléfono desbloqueado puede verlos.
        </T>
      </Card>
      <Card>
        <T bold>Responsable y conservación</T>
        {notice.controller && <T selectable>{notice.controller}</T>}
        {notice.address && <T selectable>{notice.address}</T>}
        {ready ? (
          <>
            <T>Base jurídica informada por el responsable · {notice.basis}</T>
            <T>{notice.retention}</T>
            <T selectable>{notice.email}</T>
            <Btn title="Abrir política completa" kind="soft" onPress={() => open(notice.policy!)} />
          </>
        ) : (
          <T>
            Aviso provisional para pruebas con datos ficticios. Falta completar la identificación del
            responsable, el contacto, la política, la base jurídica o los plazos. Consulta a la organización
            que te entregó la aplicación. La nube está deshabilitada.
          </T>
        )}
        <T>
          La papelera conserva los datos hasta su eliminación. No hay vencimiento automático. En un inventario
          sin vincular puedes eliminar un registro desde la papelera. Las exportaciones, respaldos y otros
          dispositivos requieren gestión separada.
        </T>
      </Card>
      <Card>
        <T bold>Nube y archivos</T>
        <T>
          La nube opcional usa Supabase para autenticarte con correo y contraseña. Al sincronizar se envían
          inventario, papelera, fotos e identificadores de cuenta y cambios. Los dispositivos con esa cuenta
          comparten el inventario. Desactivar la nube detiene los próximos envíos y elimina la sesión local.
          Los datos ya enviados permanecen.
        </T>
        {notice.transfer && <T>{notice.transfer}</T>}
        <T>
          Las exportaciones son archivos legibles por quien las reciba. Usa copias cifradas y guarda la clave
          por separado. No se toman decisiones automatizadas sobre personas.
        </T>
      </Card>
      <Card>
        <T bold>Ejercer tus derechos</T>
        <T>
          Consulta y corrige registros en Historial. Para ejercer tus derechos o retirar un consentimiento
          contacta al responsable. Puedes reclamar ante la Agencia de Protección de Datos Personales.
        </T>
        {ready ? (
          <>
            <Muted>
              Elige una solicitud y completa el correo antes de enviarlo. No adjuntes contraseñas ni
              documentos de identidad. Para pedir bloqueo temporal, indica el fundamento y la rectificación,
              supresión u oposición relacionada.
            </Muted>
            {rights.map((right) => (
              <Btn key={right} kind="soft" title={right} onPress={() => open(requestUrl(right)!)} />
            ))}
          </>
        ) : (
          <Muted>
            Puedes solicitar acceso, rectificación, supresión, oposición, bloqueo y portabilidad a la
            organización responsable.
          </Muted>
        )}
      </Card>
      {onContinue && <Btn title="Continuar" onPress={onContinue} />}
    </Screen>
  );
}
