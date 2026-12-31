import React, { useState } from 'react';
import { Image, Linking, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import {
  Check,
  History,
  House,
  Pencil,
  RotateCcw,
  ScanBarcode,
  Share2,
  QrCode,
  Trash2,
} from 'lucide-react-native';
import { type Draft, emptyDraft, InputError } from '@/core/model';
import { attempt, confirm, useApp } from '@/state';
import {
  Screen,
  Sheet,
  Btn,
  T,
  Muted,
  Card,
  CopyButton,
  dateLabel,
  DetailsFields,
  shareRecord,
  Tile,
  useColors,
  row,
  spaced,
  goBack,
} from '@/ui';

export default function Detail() {
  const {
      id,
      new: fresh,
      edit: editNow,
    } = useLocalSearchParams<{ id: string; new?: string; edit?: string }>(),
    { store, changed, setDraft, syncing, message } = useApp(),
    c = useColors();
  const [qr, setQr] = useState(false),
    [edit, setEdit] = useState(false),
    [values, set] = useState<Draft>(emptyDraft),
    [expected, expect] = useState('');
  const r = id ? store.registration(id) : null;
  const openEditor = () => {
    if (!r || r.deleted_at) return;
    const { brand, model, manufacturer_serial, observations, status, category_id, destination_device_id } = r;
    set({ brand, model, manufacturer_serial, observations, status, category_id, destination_device_id });
    expect(r.edit_id);
    setEdit(true);
  };
  React.useEffect(() => {
    if (editNow === '1') openEditor();
  }, [editNow, id]);
  if (!r)
    return (
      <Screen title="Registro" back>
        <Muted>No se encontró el registro.</Muted>
      </Screen>
    );
  const success = fresh === '1' && !r.deleted_at;
  const cat = store.categories().find((cat) => cat.id === r.category_id)!.name,
    destination = store.destinations().find((d) => d.id === r.destination_device_id)?.name;
  const info = [
    ['Tipo de dispositivo', cat],
    ['Marca', r.brand],
    ['Modelo', r.model],
    ['Serie del fabricante', r.manufacturer_serial],
    ['UUID interno', r.id],
    ['Última modificación', dateLabel(r.updated_at)],
    ['Código de barras original', r.barcode],
    ['Formato', r.barcode_format.toUpperCase()],
    ['Equipo de destino', destination],
    ['Fecha y hora', dateLabel(r.created_at)],
    ['Estado', r.status],
    [
      'Sincronización',
      r.sync_status === 'synced'
        ? 'Sincronizado'
        : r.sync_status === 'conflict'
          ? 'Requiere revisión'
          : store.meta('owner')
            ? syncing
              ? 'Sincronizando'
              : message
                ? 'Error de sincronización'
                : 'Pendiente'
            : 'Pendiente · Solo local',
    ],
    ['Observaciones', r.observations],
  ];
  function move(deleted: boolean) {
    if (!r) return;
    confirm(
      deleted ? '¿Mover a la papelera?' : '¿Recuperar registro?',
      deleted
        ? 'Podrás recuperarlo desde el historial. La serie quedará reservada.'
        : 'Se recuperará el registro con su serie original.',
      deleted ? 'Mover' : 'Recuperar',
      () => {
        store.edit(r.id, { deleted_at: deleted ? store.now() : null }, r.edit_id);
        changed();
        goBack();
      },
      deleted,
    );
  }
  function save() {
    if (!r) return;
    const { category_id, ...patch } = values;
    store.edit(id, patch, expected);
    changed();
    setEdit(false);
  }
  return (
    <Screen
      back
      title={r.deleted_at ? 'En la papelera' : success ? 'Registro exitoso' : 'Detalle del registro'}
    >
      <Card style={{ alignItems: 'center', gap: 11, paddingVertical: 22 }}>
        {success && <Tile icon={Check} size={58} bg="#16A34A" color="white" />}
        <Muted>{success ? 'Dispositivo guardado · Número de serie' : 'Número de serie'}</Muted>
        <T
          selectable
          color={c.blue}
          bold
          size={r.generated_serial.length > 22 ? 23 : 30}
          style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}
        >
          {r.generated_serial}
        </T>
        <View style={{ width: '100%', gap: 10 }}>
          <CopyButton serial={r.generated_serial} />
          <Btn
            title="Compartir por WhatsApp"
            kind="soft"
            onPress={() =>
              void attempt(async () => {
                try {
                  await Linking.openURL('whatsapp://send?text=' + encodeURIComponent(r.generated_serial));
                } catch {
                  throw new InputError(
                    'WhatsApp no está disponible. Usa Compartir para elegir otra aplicación.',
                  );
                }
              })
            }
          />
          <View style={row}>
            <Btn
              style={{ flex: 1 }}
              title="Compartir"
              icon={Share2}
              kind="soft"
              onPress={() => void attempt(() => Share.share({ message: r.generated_serial }))}
            />
            <Btn style={{ flex: 1 }} title="Ver QR" icon={QrCode} kind="soft" onPress={() => setQr(true)} />
          </View>
        </View>
      </Card>
      {success && (
        <Btn
          icon={ScanBarcode}
          title="Escanear otro dispositivo"
          onPress={() => {
            setDraft({ ...emptyDraft, category_id: r.category_id });
            router.replace('/camara');
          }}
        />
      )}
      <Card>
        <View style={spaced}>
          <T bold size={18}>
            Datos del equipo
          </T>
          {!r.deleted_at && (
            <Btn
              title="Editar"
              icon={Pencil}
              kind="plain"
              style={{ minHeight: 38, paddingHorizontal: 2 }}
              onPress={openEditor}
            />
          )}
        </View>
        {info.map(([label, v]) => (
          <View key={label} style={{ gap: 3 }}>
            <Muted>{label}</Muted>
            <T selectable bold={label === 'Código de barras original'}>
              {v || 'Sin especificar'}
            </T>
          </View>
        ))}
        {r.image_url && (
          <Image
            source={{ uri: r.image_url }}
            accessibilityLabel="Fotografía del código de barras"
            resizeMode="contain"
            style={{ width: '100%', height: 210, borderRadius: 12 }}
          />
        )}
      </Card>
      <Btn
        title="Compartir registro"
        kind="soft"
        icon={Share2}
        onPress={() => shareRecord(r, cat, destination)}
      />
      {success && (
        <>
          <Btn
            icon={History}
            title="Ver historial"
            kind="soft"
            onPress={() => router.dismissTo('/historial')}
          />
          <Btn icon={House} title="Volver al inicio" kind="plain" onPress={() => router.dismissTo('/')} />
        </>
      )}
      <Btn
        icon={r.deleted_at ? RotateCcw : Trash2}
        title={r.deleted_at ? 'Recuperar registro' : success ? 'Deshacer registro' : 'Eliminar registro'}
        kind={r.deleted_at ? 'primary' : 'danger'}
        onPress={() => move(!r.deleted_at)}
      />
      {r.deleted_at &&
        (store.meta('owner') ? (
          <Muted>
            Para eliminar en todos los dispositivos, solicita la supresión en Configuración → Privacidad y
            derechos.
          </Muted>
        ) : (
          <Btn
            title="Eliminar definitivamente"
            kind="danger"
            onPress={() =>
              confirm(
                '¿Eliminar definitivamente?',
                'Se borrarán este registro y su foto del inventario local. Las copias y exportaciones anteriores conservan sus datos. Esta acción no se puede deshacer.',
                'Eliminar',
                () => {
                  store.purgeLocal(r.id, r.edit_id);
                  changed();
                  goBack();
                },
                true,
              )
            }
          />
        ))}
      <Sheet title="Código QR de la serie" visible={qr} close={() => setQr(false)}>
        <View style={{ backgroundColor: 'white', borderRadius: 16, alignSelf: 'center', padding: 22 }}>
          <QRCode value={r.generated_serial} size={220} />
        </View>
        <T selectable bold style={{ textAlign: 'center' }}>
          {r.generated_serial}
        </T>
        <CopyButton serial={r.generated_serial} />
      </Sheet>
      <Sheet title="Editar información" visible={edit} close={() => setEdit(false)}>
        <DetailsFields value={values} onChange={set} />
        <Btn title="Guardar cambios" onPress={() => void attempt(save)} />
      </Sheet>
    </Screen>
  );
}
