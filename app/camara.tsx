import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Linking,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Redirect } from 'expo-router';
import { discardTemporary } from '@/data/images';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useAudioPlayer } from 'expo-audio';
import { launchImageLibraryAsync } from 'expo-image-picker';
import {
  Camera,
  Flashlight,
  FlashlightOff,
  Images,
  Keyboard,
  RefreshCw,
  TriangleAlert,
  X,
} from 'lucide-react-native';
import { barcodeTypes, fromImage, photo, type Picture } from '@/data/images';
import { CameraZoom, useCameraZoom } from '@/CameraZoom';
import { decodeEvent, emptyDraft, friendly, InputError, type Reading, type Registration } from '@/core/model';
import { useApp, attempt } from '@/state';
import {
  Btn,
  T,
  Sheet,
  Field,
  dateLabel,
  CopyButton,
  spaced,
  Round,
  goBack,
  Muted,
  useColors,
  Tap,
} from '@/ui';

type Panel =
  | { kind: 'manual' }
  | { kind: 'confirm'; reading: Reading }
  | { kind: 'duplicate'; reading: Reading; old: Registration; unique: boolean }
  | { kind: 'error'; message: string };
const Frame = React.memo(function Frame() {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) => Animated.timing(y, { toValue, duration: 1400, useNativeDriver: true })),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [y]);
  return (
    <View
      style={{
        height: 178,
        width: '90%',
        alignSelf: 'center',
        borderWidth: 1,
        borderRadius: 23,
        borderColor: '#FFFFFF60',
        justifyContent: 'center',
      }}
    >
      {[0, 1, 2, 3].map((n) => (
        <View
          key={n}
          style={{
            position: 'absolute',
            width: 40,
            height: 40,
            borderColor: '#FFF',
            borderTopLeftRadius: 22,
            borderTopWidth: 4,
            borderLeftWidth: 4,
            ...(n < 2 ? { top: -2 } : { bottom: -2 }),
            ...(n === 0 || n === 3 ? { left: -2 } : { right: -2 }),
            transform: [{ rotate: n * 90 + 'deg' }],
          }}
        />
      ))}
      <Animated.View
        style={{
          marginHorizontal: 13,
          height: 3,
          borderRadius: 2,
          backgroundColor: '#5CFFF2',
          shadowColor: '#1DECD8',
          shadowOpacity: 0.95,
          shadowRadius: 6,
          transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-68, 68] }) }],
        }}
      />
    </View>
  );
});
export default function Scanner() {
  const { draft: selected, setDraft, store, prefs, changed, version } = useApp(),
    c = useColors();
  // Retain the selection until navigation finishes, even after clearing the next scan.
  const [draft, updateDraft] = useState(selected);
  const [last, setLast] = useState<Registration | null>(null);
  const [maker, setMaker] = useState('');
  const [retry, setRetry] = useState('');
  const manualRunning = useRef(false);
  const [count, setCount] = useState(0);
  const lastCode = useRef('');
  const committing = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const finished = useRef(false);
  const resumeAt = useRef(0);
  const category = React.useMemo(
    () => store.categories().find((o) => o.id === draft.category_id),
    [store, draft.category_id, version],
  );
  const { height, fontScale } = useWindowDimensions();
  const [perm, request, recheck] = useCameraPermissions(),
    focused = useIsFocused();
  const asked = useRef(false),
    lock = useRef(false),
    alive = useRef(true);
  const camera = useRef<CameraView>(null),
    sound = useAudioPlayer(require('../assets/confirm.wav'));
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [torch, setTorch] = useState(false);
  const [manual, setManual] = useState(''),
    [panel, setPanel] = useState<Panel | null>(null),
    [busy, setBusy] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const enabled = !!perm?.granted && !failed && focused && active;
  const zoom = useCameraZoom(enabled && ready);
  useEffect(() => {
    alive.current = true;
    const sub = AppState.addEventListener('change', (s) => {
      setActive(s === 'active');
      if (s === 'active') void recheck();
      else {
        setReady(false);
        setTorch(false);
      }
    });
    return () => {
      clearTimeout(retryTimer.current);
      sub.remove();
      alive.current = false;
    };
  }, [recheck]);
  useEffect(() => {
    if (category && perm?.status === 'undetermined' && !asked.current && focused) {
      asked.current = true;
      void attempt(request);
    }
  }, [category, perm, request, focused]);
  if (!category) return <Redirect href="/escanear" />;
  function resume() {
    manualRunning.current = false;
    resumeAt.current = Date.now() + 1500;
    setPanel(null);
    setBusy(false);
    lock.current = false;
  }
  function manualEntry() {
    lock.current = true;
    clearTimeout(retryTimer.current);
    manualRunning.current = false;
    setManual('');
    setRetry('');
    setPanel({ kind: 'manual' });
  }
  function view(id: string, created = false, edit = false) {
    finished.current = true;
    setPanel(null);
    setDraft({ ...emptyDraft, category_id: draft.category_id });
    router.replace({
      pathname: '/registro',
      params: { id, edit: edit ? '1' : '0', new: created ? '1' : '0' },
    });
  }
  function save(reading: Reading, again = false) {
    if (!alive.current || finished.current || committing.current) return;
    committing.current = true;
    try {
      const effective = again ? { ...draft, manufacturer_serial: maker.trim() || null } : draft;
      const result = store.register(effective, reading, again);
      changed();
      if (result.kind === 'duplicate') {
        setBusy(false);
        setMaker(draft.manufacturer_serial ?? '');
        setPanel({ kind: 'duplicate', reading, old: result.record, unique: !!result.unique });
        return;
      }
      if (prefs.vibration_enabled) Vibration.vibrate(65);
      if (prefs.sound_enabled)
        void sound
          .seekTo(0)
          .then(() => sound.play())
          .catch(() => {});
      if (!prefs.continuous) {
        view(result.record.id, true);
        return;
      }
      lastCode.current = reading.barcode;
      const next = { ...draft, manufacturer_serial: null };
      updateDraft(next);
      setDraft(next);
      setLast(result.record);
      setCount((n) => n + 1);
      resume();
      resumeAt.current = Date.now() + 650;
    } catch (e) {
      setBusy(false);
      setPanel({ kind: 'error', message: friendly(e) });
    } finally {
      // Keep the lock across both taps until React has removed the previous button.
      setTimeout(() => {
        committing.current = false;
      }, 350);
    }
  }
  async function take() {
    const pic = await camera.current?.takePictureAsync({ quality: 0.85, shutterSound: false });
    if (!pic) throw new InputError('No se pudo tomar la fotografía. Inténtalo de nuevo.');
    return pic;
  }
  async function run(mode: 'live' | 'photo' | 'gallery' | 'manual', result?: { data: string; type: string }) {
    if (finished.current || (mode === 'live' && (zoom.isAdjusting() || Date.now() < resumeAt.current)))
      return;
    if (mode === 'live' && (!enabled || !ready || lastCode.current === result?.data)) return;
    if ((lock.current && mode !== 'manual') || committing.current || busy) return;
    if (mode === 'manual') {
      if (manualRunning.current) return;
      manualRunning.current = true;
    }
    setRetry('');
    lock.current = true;
    setBusy(true);
    setPanel(null);
    let pic: Picture | undefined;
    try {
      if (mode === 'gallery') {
        const selection = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
        if (selection.canceled) {
          resume();
          return;
        }
        pic = selection.assets[0];
      }
      if (mode === 'photo') pic = await take();
      if (pic) result = await fromImage(pic);
      if (!result?.data.trim() || result.data.includes('\0') || result.data.length > 4096)
        throw new InputError('El código está vacío o no es válido. Admite hasta 4096 caracteres.');
      if (!alive.current) return;
      const decoded = decodeEvent(result);
      await store.core.process({ op: 'validate', ...decoded });
      const image_url =
        prefs.save_photographs && mode !== 'manual' ? await photo((pic ??= await take())) : null;
      if (!alive.current) return;
      const reading = { ...decoded, image_url };
      if (prefs.automatic_save || store.duplicate(reading.barcode)) save(reading);
      else {
        setBusy(false);
        setPanel({ kind: 'confirm', reading });
      }
    } catch (e) {
      if (alive.current) {
        setBusy(false);
        if (mode === 'live') {
          setRetry('Lectura incompleta · Reintentando…');
          clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => {
            if (alive.current) {
              setRetry('');
              if (!manualRunning.current) lock.current = false;
            }
          }, 900);
          return;
        }
        setPanel({
          kind: 'error',
          message:
            e instanceof InputError
              ? e.message
              : 'No se pudo procesar la imagen. Prueba otra vez o ingresa el código manualmente.',
        });
      }
    } finally {
      if (pic) discardTemporary(pic.uri);
    }
  }
  return (
    <View style={{ flex: 1, backgroundColor: '#071224' }}>
      <StatusBar style="light" />
      {enabled && (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          autofocus="off"
          mode="picture"
          enableTorch={zoom.torch && torch && !panel}
          zoom={zoom.value}
          onCameraReady={() => setReady(true)}
          onMountError={() => {
            setFailed(true);
            setReady(false);
          }}
          barcodeScannerSettings={{ barcodeTypes }}
          onBarcodeScanned={ready && !panel && !busy ? (e) => void run('live', e) : undefined}
        />
      )}
      <SafeAreaView style={{ flex: 1, backgroundColor: '#02061733' }}>
        <ScrollView
          scrollEnabled={!enabled || height < 600 || fontScale > 1.4}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', padding: 18, gap: 14 }}
        >
          <View style={spaced}>
            <Round inverse label="Cancelar" icon={X} onPress={goBack} />
            <View style={{ backgroundColor: '#0F172ACC', padding: 12, borderRadius: 30, flexShrink: 1 }}>
              <T color="white" bold numberOfLines={1}>
                {category.name}
              </T>
            </View>
            {enabled && zoom.torch ? (
              <Round
                inverse
                label={torch ? 'Apagar linterna' : 'Encender linterna'}
                icon={torch ? FlashlightOff : Flashlight}
                onPress={() => setTorch(!torch)}
              />
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>
          {!!retry && (
            <T color="#FECACA" bold accessibilityLiveRegion="polite">
              {retry}
            </T>
          )}
          {prefs.continuous === 1 && (
            <View style={{ backgroundColor: '#064E3BEF', padding: 12, borderRadius: 16, gap: 6 }}>
              <T bold color="white" accessibilityLiveRegion="polite">
                {count
                  ? count + ' guardados · ' + last?.generated_serial
                  : 'Escaneo continuo · Cambia de etiqueta tras cada lectura'}
              </T>
              {last && (
                <View style={spaced}>
                  <Tap label="Ver último registro" onPress={() => view(last.id, true)}>
                    <T color="#B8FFEB" bold>
                      Ver registro
                    </T>
                  </Tap>
                  <Tap
                    label="Repetir etiqueta"
                    onPress={() => {
                      lastCode.current = '';
                      setLast(null);
                    }}
                  >
                    <T color="#B8FFEB" bold>
                      Repetir etiqueta
                    </T>
                  </Tap>
                </View>
              )}
            </View>
          )}
          {enabled ? (
            <View style={{ flexGrow: 1, alignItems: 'center', gap: 12 }}>
              <View
                {...zoom.pinchEvents}
                style={{
                  flexGrow: 1,
                  width: '100%',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 20,
                }}
              >
                <Frame />
                <View
                  pointerEvents="none"
                  style={{
                    backgroundColor: '#020617B8',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 16,
                    gap: 3,
                  }}
                >
                  <T color="white" bold style={{ textAlign: 'center' }}>
                    Centra un solo código en el recuadro
                  </T>
                  {zoom.controls.ready && zoom.controls.max > 1 && (
                    <T color="#C9E4FF" size={13} style={{ textAlign: 'center' }}>
                      Pellizca para ajustar el zoom
                    </T>
                  )}
                </View>
              </View>
              <CameraZoom {...zoom.controls} />
            </View>
          ) : (
            <View style={{ alignItems: 'center', gap: 14 }}>
              <Camera color="#93C5FD" size={52} />
              <T color="white" size={20} bold>
                {failed ? 'Cámara no disponible' : 'Acceso a la cámara'}
              </T>
              <T color="white" style={{ textAlign: 'center' }}>
                También puedes elegir una imagen o escribir el código.
              </T>
              <Btn
                title={failed ? 'Reintentar' : perm?.canAskAgain ? 'Permitir acceso' : 'Abrir ajustes'}
                onPress={() =>
                  failed
                    ? setFailed(false)
                    : void attempt(() => (perm?.canAskAgain ? request() : Linking.openSettings()))
                }
              />
            </View>
          )}
          <View style={[spaced, { padding: 14, backgroundColor: '#0F172AE6', borderRadius: 28 }]}>
            <Tap
              label="Galería"
              disabled={busy}
              onPress={() => void run('gallery')}
              style={{ alignItems: 'center', gap: 6, flex: 1 }}
            >
              <Images size={25} color="white" />
              <T size={13} color="white">
                Galería
              </T>
            </Tap>
            {busy ? (
              <ActivityIndicator color="white" size="large" />
            ) : (
              <Tap
                label="Tomar fotografía"
                disabled={!enabled || !ready}
                onPress={() => void run('photo')}
                style={{ borderWidth: 3, borderColor: 'white', borderRadius: 40, padding: 5 }}
              >
                <View style={{ backgroundColor: 'white', borderRadius: 32, padding: 16 }}>
                  <Camera size={26} color="#0F172A" />
                </View>
              </Tap>
            )}
            <Tap
              label="Ingreso manual"
              disabled={busy}
              onPress={manualEntry}
              style={{ alignItems: 'center', gap: 6, flex: 1 }}
            >
              <Keyboard size={25} color="white" />
              <T size={13} color="white">
                Manual
              </T>
            </Tap>
          </View>
        </ScrollView>
      </SafeAreaView>
      <Sheet
        visible={!!panel}
        close={resume}
        title={
          panel?.kind === 'manual'
            ? 'Ingreso manual'
            : panel?.kind === 'duplicate'
              ? 'Código registrado'
              : panel?.kind === 'confirm'
                ? 'Confirmar lectura'
                : 'Lectura interrumpida'
        }
      >
        {panel?.kind === 'manual' && (
          <>
            <Field
              label="Código de barras"
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
              maxLength={4096}
              value={manual}
              onChangeText={setManual}
            />
            <Btn
              title="Continuar"
              disabled={!manual.trim()}
              onPress={() => void run('manual', { data: manual, type: 'manual' })}
            />
          </>
        )}
        {panel?.kind === 'confirm' && (
          <>
            <Muted>Código detectado</Muted>
            <T selectable size={20} bold>
              {panel.reading.barcode}
            </T>
            <Btn title="Guardar registro" onPress={() => save(panel.reading)} />
          </>
        )}
        {panel?.kind === 'duplicate' && (
          <>
            <TriangleAlert color={c.red} />
            <T bold>
              {panel.unique
                ? 'Este identificador ya pertenece a un equipo'
                : 'Este código de barras ya se encuentra registrado'}
            </T>
            <T>
              {store.categories().find((o) => o.id === panel.old.category_id)?.name} · {panel.old.brand}{' '}
              {panel.old.model}
            </T>
            <Muted>
              {dateLabel(panel.old.created_at)} · {panel.old.deleted_at ? 'En la papelera' : panel.old.status}
            </Muted>
            <Muted>Código original</Muted>
            <T selectable>{panel.old.barcode}</T>
            {panel.old.manufacturer_serial && <T>Fabricante · {panel.old.manufacturer_serial}</T>}
            <Muted>Serie interna</Muted>
            <T selectable color={c.blue} bold size={21}>
              {panel.old.generated_serial}
            </T>
            <CopyButton serial={panel.old.generated_serial} />
            <Btn title="Ver registro" kind="soft" onPress={() => view(panel.old.id)} />
            {!panel.old.deleted_at && (
              <Btn title="Editar registro" kind="soft" onPress={() => view(panel.old.id, false, true)} />
            )}
            {!panel.unique && (
              <>
                <Muted>Si es otra unidad del mismo producto, indica su serie si la conoces.</Muted>
                <Field
                  label="Serie del fabricante (opcional)"
                  value={maker}
                  onChangeText={setMaker}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Btn title="Registrar otra unidad" kind="soft" onPress={() => save(panel.reading, true)} />
              </>
            )}
            <Btn title="Volver a escanear" kind="plain" onPress={resume} />
          </>
        )}
        {panel?.kind === 'error' && (
          <>
            <T>{panel.message}</T>
            <Btn title="Volver a escanear" icon={RefreshCw} onPress={resume} />
            <Btn title="Ingresar manualmente" kind="soft" onPress={manualEntry} />
          </>
        )}
        <Btn title="Cancelar" kind="plain" onPress={resume} />
      </Sheet>
    </View>
  );
}
