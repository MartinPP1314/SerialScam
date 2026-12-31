import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  CalendarDays,
  Cloud,
  CloudOff,
  History,
  MonitorSmartphone,
  Settings,
  Smartphone,
  ClipboardList,
  ChevronRight,
} from 'lucide-react-native';
import { useApp } from '@/state';
import { Screen, Tap, T, Tile, Card, Entry, Section, Muted, useColors, row, spaced, shadow } from '@/ui';
import { ScanArt, Background } from '@/art';

export default function Home() {
  const { store, session, online, syncing, message } = useApp(),
    c = useColors();
  const { total, today } = store.counts(),
    recent = store.list({}, 5);
  const status = !session
    ? 'Local'
    : !online
      ? 'Sin conexión'
      : syncing
        ? 'Sincronizando'
        : message
          ? 'Error de sincronización'
          : store.pending()
            ? 'Pendiente'
            : 'Al día';
  const Status = !session ? Smartphone : online ? Cloud : CloudOff;
  const history = () => router.navigate('/historial');
  return (
    <Screen>
      <View style={[spaced, { paddingVertical: 4 }]}>
        <View style={[row, { gap: 10 }]}>
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: 42, height: 42, borderRadius: 13 }}
          />
          <T size={24} bold>
            Serial
            <T size={24} bold color={c.blue}>
              Scan
            </T>
          </T>
        </View>
        <Tap
          label={'Sincronización. ' + status}
          onPress={() => router.push('/nube')}
          style={[
            row,
            {
              gap: 6,
              backgroundColor: c.paper,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderWidth: 1,
              borderColor: c.edge,
              borderRadius: 22,
              flexShrink: 1,
            },
          ]}
        >
          <Status color={status === 'Al día' ? c.green : c.muted} size={16} />
          <T color={c.muted} bold size={12} numberOfLines={1} style={{ flexShrink: 1 }}>
            {status}
          </T>
        </Tap>
      </View>
      <View style={{ gap: 12 }}>
        <View style={spaced}>
          <T size={22} bold>
            Resumen
          </T>
          <Muted>
            {new Date().toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'long' })}
          </Muted>
        </View>
        <Card style={{ ...row, paddingVertical: 18, paddingHorizontal: 15, gap: 10 }}>
          {(
            [
              [Boxes, 'Dispositivos', total],
              [CalendarDays, 'Hoy', today],
            ] as const
          ).map(([Icon, label, n], i) => (
            <React.Fragment key={label}>
              {!!i && <View style={{ width: 1, height: '85%', backgroundColor: c.edge }} />}
              <View style={[row, { flex: 1, justifyContent: 'center', gap: 10 }]}>
                <Tile icon={Icon} size={42} bg={i ? c.mint : c.wash} color={i ? c.green : c.blue} />
                <View style={{ flexShrink: 1 }}>
                  <T size={26} bold adjustsFontSizeToFit numberOfLines={1}>
                    {n.toLocaleString('es-CL')}
                  </T>
                  <Muted>{label}</Muted>
                </View>
              </View>
            </React.Fragment>
          ))}
        </Card>
      </View>
      <Tap
        label="Escanear código"
        onPress={() => router.navigate('/escanear')}
        style={[
          shadow,
          {
            borderRadius: 24,
            backgroundColor: '#2563EB',
            shadowColor: '#1E51CD',
            shadowOpacity: 0.24,
            shadowOffset: { width: 0, height: 7 },
          },
        ]}
      >
        <View style={{ overflow: 'hidden', borderRadius: 24, minHeight: 165, justifyContent: 'center' }}>
          <View style={StyleSheet.absoluteFill}>
            <Background />
          </View>
          <View style={{ position: 'absolute', top: 0, bottom: 0, right: 2, width: '52%' }}>
            <ScanArt />
          </View>
          <View style={{ padding: 22, gap: 16, width: '58%' }}>
            <T color="white" bold size={26} style={{ lineHeight: 30 }}>
              Escanear{'\n'}código
            </T>
            <View
              style={{
                backgroundColor: '#FFFFFF',
                alignSelf: 'flex-start',
                paddingVertical: 7,
                paddingHorizontal: 16,
                borderRadius: 28,
              }}
            >
              <ArrowRight size={22} color="#2563EB" strokeWidth={2.6} />
            </View>
          </View>
        </View>
      </Tap>
      <View style={{ gap: 12 }}>
        <T size={18} bold>
          Accesos rápidos
        </T>
        <View style={{ ...row, alignItems: 'stretch', gap: 10 }}>
          {(
            [
              [History, 'Historial', history],
              [MonitorSmartphone, 'Administrar dispositivos', () => router.push('/dispositivos')],
              [Settings, 'Configuración', () => router.navigate('/ajustes')],
            ] as const
          ).map(([Icon, title, go]) => (
            <Tap
              key={title}
              onPress={go}
              style={{
                ...shadow,
                flex: 1,
                gap: 9,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: c.edge,
                backgroundColor: c.paper,
                borderRadius: 18,
                paddingVertical: 15,
                paddingHorizontal: 3,
              }}
            >
              <Icon size={25} color={c.blue} />
              <T size={13} bold style={{ textAlign: 'center' }}>
                {title}
              </T>
            </Tap>
          ))}
        </View>
      </View>
      <View style={{ gap: 9 }}>
        <Section title="Últimos registros" action="Ver todos" onPress={history} />
        <Card style={{ paddingVertical: 7, gap: 0 }}>
          {recent.length ? (
            recent.map((r) => <Entry key={r.id} r={r} />)
          ) : (
            <Tap style={[row, { paddingVertical: 8 }]} onPress={() => router.navigate('/escanear')}>
              <Tile icon={ClipboardList} />
              <View style={{ flex: 1, gap: 4 }}>
                <T bold>Aún no hay registros</T>
                <Muted>Escanea tu primer dispositivo.</Muted>
              </View>
              <ChevronRight size={18} color={c.muted} />
            </Tap>
          )}
        </Card>
      </View>
    </Screen>
  );
}
