import React, { useState } from 'react';
import { cloudAvailable } from '@/data/cloud';
import { isNext } from '@/data/engine';
import { notice } from '@/core/privacy';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react-native';
import { attempt, confirm, useApp } from '@/state';
import { conflicts, resolve } from '@/core/sync';
import { InputError, type Row } from '@/core/model';
import { Btn, Card, Screen, T, Tile, Muted, Field, Section, SwitchRow, dateLabel, useColors } from '@/ui';
function description(r: Row) {
  return 'generated_serial' in r
    ? [
        r.generated_serial,
        r.brand,
        r.model,
        r.manufacturer_serial,
        r.status,
        r.observations,
        r.deleted_at ? 'En papelera' : 'Activo',
      ]
        .filter(Boolean)
        .join(' · ')
    : [r.name, 'prefix' in r ? r.prefix : r.description, r.active ? 'Activo' : 'Inactivo']
        .filter(Boolean)
        .join(' · ');
}

export default function CloudScreen() {
  const {
      enableCloud,
      disableCloud,
      cloud,
      store,
      session,
      sync,
      syncing,
      online,
      message,
      changed,
      login,
      prefs,
    } = useApp(),
    c = useColors();
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false);
  const last = store.meta('lastSync');
  const access = (signup: boolean) =>
    confirm(
      signup ? 'Crear cuenta' : 'Vincular inventario',
      'Usa la misma cuenta en tus teléfonos. Esta instalación quedará vinculada a una sola cuenta. La sincronización incluye registros, papelera y fotos.',
      signup ? 'Crear cuenta' : 'Iniciar sesión',
      async () => {
        setBusy(true);
        try {
          await login(email.trim(), password, signup);
          setPassword('');
        } finally {
          setBusy(false);
        }
      },
    );
  return (
    <Screen title="Sincronización" back>
      <Card>
        <Tile icon={online ? Cloud : CloudOff} size={52} />
        <T bold size={19}>
          {session?.user.email || 'Inventario local'}
        </T>
        <Muted>
          {online ? 'Con conexión' : 'Sin conexión'} · {store.pending()} cambios pendientes
        </Muted>
        <Muted>{last ? 'Última sincronización ' + dateLabel(last) : 'Sin sincronizaciones anteriores'}</Muted>
        <Muted>
          {store.remaining()
            ? store.remaining() + ' series cortas disponibles en este teléfono.'
            : 'Sin un rango reservado se agrega un identificador único a la serie.'}
        </Muted>
        {message ? <T color={c.red}>{message}</T> : null}
        {session && (
          <>
            <SwitchRow
              title="Sincronización automática"
              value={!!prefs.auto_sync}
              onChange={(v) =>
                void attempt(() => {
                  store.changeSettings({ auto_sync: v ? 1 : 0 });
                  changed();
                })
              }
            />
            <Btn
              title={syncing ? 'Sincronizando…' : 'Sincronizar ahora'}
              icon={RefreshCw}
              disabled={syncing || !online}
              onPress={() => void sync()}
            />
          </>
        )}
      </Card>
      <Card>
        <Btn title="Privacidad y derechos" kind="plain" onPress={() => router.push('/privacidad')} />
        {cloud && (
          <Btn
            title="Desactivar nube"
            kind="danger"
            disabled={busy || syncing}
            onPress={() =>
              confirm(
                '¿Desactivar nube?',
                'Se quitará la sesión de este teléfono y se detendrán los envíos. El inventario local seguirá vinculado. Para eliminar los datos remotos o la cuenta, solicita la supresión al responsable.',
                'Desactivar',
                disableCloud,
                true,
              )
            }
          />
        )}
      </Card>
      {isNext ? (
        <Card>
          <T bold>Pruebas locales</T>
          <Muted>
            SerialScan Next no se conecta al inventario en la nube. Usa exclusivamente datos de prueba.
          </Muted>
        </Card>
      ) : !cloud && cloudAvailable ? (
        <Card>
          <T bold>Conectar con Supabase</T>
          <T>{notice.transfer}</T>
          <Muted>
            Al activar la nube podrás iniciar sesión. Sincronizar comparte registros, fotos y papelera con los
            dispositivos de tu cuenta. Puedes desactivarla aquí en cualquier momento.
          </Muted>
          <Btn title="Activar nube en este teléfono" onPress={() => void attempt(enableCloud)} />
        </Card>
      ) : !cloud ? (
        <Card>
          <T bold>La nube no está configurada</T>
          <Muted>
            El inventario funciona sin internet. Para vincular otros teléfonos, completa el aviso de
            privacidad y configura Supabase en el proyecto siguiendo la guía de instalación de SerialScan.
          </Muted>
        </Card>
      ) : !session ? (
        <Card>
          <T bold size={18}>
            Acceder a la nube
          </T>
          <Field
            label="Correo electrónico"
            value={email}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            maxLength={254}
            onChangeText={setEmail}
          />
          <Field
            label="Contraseña"
            value={password}
            autoCapitalize="none"
            secureTextEntry
            maxLength={256}
            onChangeText={setPassword}
          />
          <Btn title="Iniciar sesión" disabled={busy || !online} onPress={() => access(false)} />
          {!store.meta('owner') && (
            <Btn title="Crear cuenta" kind="plain" disabled={busy || !online} onPress={() => access(true)} />
          )}
        </Card>
      ) : (
        <>
          {conflicts(store).map(({ kind, id, server, local }) => (
            <Card key={kind + id}>
              <Section title="Conflicto de edición" />
              <Muted>Elige qué versión conservar.</Muted>
              {[local, server].map((r, i) => (
                <View key={i} style={{ gap: 8 }}>
                  <T bold>
                    {i ? 'Nube' : 'Teléfono'} · {dateLabel(r.updated_at)}
                  </T>
                  <T>{description(r)}</T>
                  {'destination_device_id' in r && (
                    <Muted>
                      Destino{' '}
                      {store.destinations().find((d) => d.id === r.destination_device_id)?.name ||
                        'sin asignar'}
                    </Muted>
                  )}
                  <Btn
                    disabled={syncing}
                    title={i ? 'Usar la nube' : 'Conservar el teléfono'}
                    kind="soft"
                    onPress={() =>
                      confirm(
                        '¿Conservar esta versión?',
                        'Se descartará la otra versión de esta edición.',
                        'Confirmar',
                        () => {
                          resolve(store, kind, id, !!i, server.rev);
                          changed();
                        },
                      )
                    }
                  />
                </View>
              ))}
            </Card>
          ))}
          <Btn
            title="Cerrar sesión"
            icon={LogOut}
            kind="plain"
            disabled={syncing}
            onPress={() =>
              confirm(
                '¿Cerrar sesión?',
                'El inventario quedará disponible en este teléfono sin sincronizar. Para volver a sincronizar, usa la misma cuenta.',
                'Cerrar sesión',
                async () => {
                  const { error } = await cloud.auth.signOut({ scope: 'local' });
                  if (error) throw new InputError('No se pudo cerrar la sesión. Revisa tu conexión.');
                },
              )
            }
          />
        </>
      )}
    </Screen>
  );
}
