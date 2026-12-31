import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  Archive,
  Boxes,
  Cloud,
  CloudDownload,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Hash,
  MonitorSmartphone,
  ShieldCheck,
} from 'lucide-react-native';
import { buildInfo, isNext } from '@/data/engine';
import { useApp, attempt } from '@/state';
import { formats, type Settings } from '@/core/model';
import { type Extension, backup, backupKey, exportFile, restore } from '@/data/files';
import {
  Screen,
  Section,
  Card,
  SwitchRow,
  T,
  Muted,
  Btn,
  Sheet,
  Field,
  MenuRow,
  Select,
  useColors,
} from '@/ui';

export default function SettingsScreen() {
  const { store, prefs, changed, session } = useApp(),
    c = useColors();
  const [panel, set] = useState(''),
    [secret, key] = useState('');
  const [length, digits] = useState(String(prefs.serial_length)),
    [format, choose] = useState(prefs.serial_format);
  const [company, setCompany] = useState(prefs.company),
    [year, setYear] = useState(''),
    [start, setStart] = useState('1');
  const config = {
    ...prefs,
    serial_format: format,
    serial_length: Number(length),
    company,
    serial_year: year ? Number(year) : null,
    first_number: Number(start),
  };
  const close = () => {
    set('');
    key('');
  };
  function update(v: Partial<Settings>) {
    void attempt(() => {
      store.changeSettings(v);
      changed();
    });
  }
  function download(ext: Extension) {
    close();
    setTimeout(() => void attempt(async () => exportFile(store, (await store.page({})).rows, ext)), 400);
  }
  const switches = [
    ['continuous', 'Escaneo continuo'],
    ['sound_enabled', 'Sonido de confirmación'],
    ['vibration_enabled', 'Vibración'],
    ['automatic_save', 'Guardado automático'],
    ['save_photographs', 'Guardar fotografías'],
    ['dark_mode', 'Modo oscuro'],
  ] as const;
  const prefix = store.categories().find((o) => o.active)?.prefix || 'NB';
  let sample = '';
  if (panel === 'Formato de serie') {
    try {
      sample = store.preview(config, prefix);
    } catch {
      sample = '';
    }
  }
  return (
    <Screen title="Configuración">
      <Muted>
        {isNext ? 'SerialScan Next' : 'SerialScan'} {buildInfo?.version} · Datos guardados en este dispositivo
      </Muted>
      {isNext && (
        <Card>
          <T bold>Versión de prueba · Compilación {buildInfo?.code}</T>
          <Muted>
            Usa datos ficticios. El inventario es independiente de SerialScan y la nube está desactivada.
          </Muted>
        </Card>
      )}
      <Card>
        <MenuRow
          title="Privacidad y derechos"
          icon={ShieldCheck}
          note="Aviso, conservación y solicitudes"
          onPress={() => router.push('/privacidad')}
        />
      </Card>
      <Section title="Inventario" />
      <Card>
        <MenuRow
          title="Números de serie"
          icon={Hash}
          note={prefs.serial_length + ' dígitos mínimos · ' + prefs.serial_format}
          onPress={() => {
            digits(String(prefs.serial_length));
            choose(prefs.serial_format);
            setCompany(prefs.company);
            setYear(prefs.serial_year?.toString() || '');
            setStart(String(prefs.first_number));
            set('Formato de serie');
          }}
        />
        <MenuRow
          title="Administrar dispositivos"
          icon={Boxes}
          note="Categorías, iconos y prefijos"
          onPress={() => router.push('/dispositivos')}
        />
        <MenuRow
          title="Equipos de destino"
          icon={MonitorSmartphone}
          onPress={() => router.push('/dispositivos?tipo=destinos')}
        />
      </Card>
      <Section title="Preferencias" />
      <Card style={{ gap: 6 }}>
        {switches.map(([k, title]) => (
          <SwitchRow key={k} title={title} value={!!prefs[k]} onChange={(v) => update({ [k]: v ? 1 : 0 })} />
        ))}
        <Muted>
          Si activas las fotos, también se incluirán en las copias y en la sincronización. El ingreso manual
          no toma fotos.
        </Muted>
      </Card>
      <Section title="Datos y respaldo" />
      <Card>
        <MenuRow
          title="Sincronización"
          icon={Cloud}
          note={session?.user.email || 'Inventario local'}
          onPress={() => router.push('/nube')}
        />
        <MenuRow
          title="Exportar información"
          icon={Download}
          note="Excel, CSV, PDF o JSON"
          onPress={() => set('Exportar inventario')}
        />
        <MenuRow
          title="Crear copia cifrada"
          icon={Archive}
          onPress={() =>
            void attempt(async () => {
              key(await backupKey());
              set('Crear copia cifrada');
            })
          }
        />
        <MenuRow title="Restaurar copia" icon={CloudDownload} onPress={() => set('Restaurar copia')} />
      </Card>

      <Sheet title={panel} visible={!!panel} close={close}>
        {panel === 'Formato de serie' && (
          <>
            <Field
              label="Prefijo de empresa (opcional)"
              value={company}
              maxLength={10}
              autoCapitalize="characters"
              onChangeText={(v) => setCompany(v.toUpperCase())}
            />
            <Field
              label="Año (vacío para usar el actual)"
              keyboardType="number-pad"
              maxLength={4}
              value={year}
              onChangeText={setYear}
            />
            <Field
              label="Primer número local (mínimo)"
              keyboardType="number-pad"
              maxLength={12}
              value={start}
              onChangeText={setStart}
            />
            <Muted>
              Se respeta el correlativo ya utilizado. Los bloques del servidor tienen su propia numeración.
            </Muted>
            <Select
              label="Orden y separador"
              options={formats.map((f) => ({
                value: f,
                label: f.replace('P', 'Prefijo').replace('Y', 'Año').replace('N', 'Número'),
              }))}
              value={format}
              change={(v) => choose(v as Settings['serial_format'])}
            />
            <Field
              label="Formato personalizado"
              value={format}
              maxLength={5}
              autoCapitalize="characters"
              onChangeText={(v) => choose(v.toUpperCase())}
            />
            <Muted>
              Usa P para la categoría, Y para el año y N para el número, una vez cada uno. Sepáralos con
              guion, punto o guion bajo.
            </Muted>
            <Field
              label="Cantidad mínima de dígitos (4 a 12)"
              keyboardType="number-pad"
              maxLength={2}
              value={length}
              onChangeText={digits}
            />
            <Card>
              <Muted>Ejemplo local sin el sufijo único</Muted>
              <T bold size={22} color={c.blue}>
                {sample || 'Revisa el formato'}
              </T>
              <Muted>Sin un rango se agrega un identificador único. Las series existentes no cambian.</Muted>
            </Card>
            <Btn
              title="Guardar formato"
              disabled={!sample}
              onPress={() => {
                update({
                  serial_format: format,
                  serial_length: Number(length),
                  company,
                  serial_year: config.serial_year,
                  first_number: config.first_number,
                });
                close();
              }}
            />
          </>
        )}
        {panel === 'Exportar inventario' && (
          <>
            <Muted>
              Incluye todos los registros activos. JSON incorpora fotografías, categorías, destinos y
              preferencias. El archivo no estará cifrado.
            </Muted>
            {(['xlsx', 'csv', 'pdf', 'json'] as const).map((ext) => (
              <Btn
                key={ext}
                icon={ext === 'pdf' ? FileText : FileSpreadsheet}
                title={ext === 'xlsx' ? 'Excel (.xlsx)' : ext.toUpperCase()}
                kind="soft"
                onPress={() => download(ext)}
              />
            ))}
          </>
        )}
        {panel === 'Crear copia cifrada' && (
          <>
            <T bold>Guarda esta clave en un lugar seguro.</T>
            <Muted>Necesitarás esta clave para restaurar la copia. No la envíes junto al archivo.</Muted>
            <Card>
              <T selectable>{secret}</T>
            </Card>
            <Btn
              title="Copiar clave"
              icon={Copy}
              kind="soft"
              onPress={() =>
                void attempt(async () => {
                  await Clipboard.setStringAsync(secret);
                  Alert.alert('Clave copiada');
                })
              }
            />
            <Btn
              title="Ya guardé la clave. Crear copia"
              icon={ShieldCheck}
              onPress={() => {
                close();
                setTimeout(() => void attempt(() => backup(store, secret)), 400);
              }}
            />
          </>
        )}
        {panel === 'Restaurar copia' && (
          <>
            <Muted>
              Se agregarán los registros que faltan y se aplicarán las preferencias guardadas. Se conservarán
              los registros existentes. Los rangos de numeración no se importan.
            </Muted>
            <Field
              label="Clave de la copia (vacía para JSON)"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              value={secret}
              onChangeText={key}
            />
            <Btn
              title="Seleccionar copia y restaurar"
              disabled={!!secret.trim() && !/^[0-9a-f]{64}$/i.test(secret.trim())}
              onPress={() => {
                close();
                setTimeout(
                  () =>
                    void attempt(async () => {
                      const n = await restore(store, secret.trim());
                      if (n !== undefined) {
                        changed();
                        Alert.alert('Copia restaurada', 'Elementos incorporados o actualizados: ' + n);
                      }
                    }),
                  400,
                );
              }}
            />
          </>
        )}
      </Sheet>
    </Screen>
  );
}
