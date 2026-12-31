import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch as Toggle,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowLeft,
  Box,
  Cctv,
  Check,
  ChevronDown,
  ChevronRight,
  Computer,
  Copy,
  Laptop,
  Monitor,
  Network,
  Printer,
  Projector,
  Tv,
  SmartphoneNfc,
  Router,
  Smartphone,
  Tablet,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useApp, attempt } from './state';
import { states, type Draft, type Registration } from './core/model';
import type { Summary } from './core/store';
export const icons = {
  laptop: Laptop,
  pc: Computer,
  monitor: Monitor,
  printer: Printer,
  tablet: Tablet,
  phone: Smartphone,
  router: Router,
  switch: Network,
  camera: Cctv,
  box: Box,
  projector: Projector,
  tv: Tv,
  smartphone: SmartphoneNfc,
};
const light = {
  bg: '#F8FAFC',
  paper: '#FFFFFF',
  ink: '#0F172A',
  muted: '#586981',
  blue: '#2563EB',
  wash: '#EBF2FF',
  edge: '#E2E8F0',
  green: '#15803D',
  mint: '#DCFCE7',
  red: '#DC2626',
  rose: '#FEF2F2',
};
const dark = {
  bg: '#0B1220',
  paper: '#142136',
  ink: '#F8FAFC',
  muted: '#A9BAD0',
  blue: '#83AFFF',
  wash: '#203963',
  edge: '#2A3B53',
  green: '#6EE7A2',
  mint: '#143829',
  red: '#FF9292',
  rose: '#401F2A',
};
export function useColors() {
  return useApp().prefs.dark_mode ? dark : light;
}
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 12 };
export const spaced: ViewStyle = { ...row, justifyContent: 'space-between' };
export const shadow: ViewStyle = {
  shadowColor: '#122A53',
  shadowOpacity: 0.055,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};
export function T({
  size = 15,
  bold = false,
  color,
  style,
  ...p
}: TextProps & { size?: number; bold?: boolean; color?: string }) {
  const c = useColors();
  return (
    <Text
      {...p}
      style={[
        {
          color: color || c.ink,
          fontSize: size,
          fontWeight: bold ? '700' : '400',
          letterSpacing: size > 20 ? -0.65 : 0,
          lineHeight: Math.round(size * 1.32),
        },
        style,
      ]}
    />
  );
}
export function Muted({ children }: { children: React.ReactNode }) {
  return (
    <T size={13} color={useColors().muted}>
      {children}
    </T>
  );
}
export function Tap({
  onPress,
  children,
  label,
  style,
  disabled,
}: {
  onPress: () => void;
  children: React.ReactNode;
  label?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [style, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      {children}
    </Pressable>
  );
}
export function Btn({
  title,
  icon: Icon,
  onPress,
  kind = 'primary',
  disabled,
  style,
}: {
  title: string;
  icon?: LucideIcon;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'plain' | 'danger' | 'white';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const color =
    kind === 'primary' ? 'white' : kind === 'danger' ? c.red : kind === 'white' ? '#1D4ED8' : c.blue;
  const bg = { primary: '#2563EB', danger: c.rose, soft: c.wash, plain: 'transparent', white: 'white' }[kind];
  return (
    <Tap
      disabled={disabled}
      onPress={onPress}
      style={[
        row,
        {
          justifyContent: 'center',
          backgroundColor: bg,
          minHeight: 51,
          borderRadius: 15,
          paddingHorizontal: 14,
          paddingVertical: 10,
          gap: 9,
        },
        style,
      ]}
    >
      {Icon && <Icon size={20} color={color} />}
      <T bold size={15} color={color} style={{ flexShrink: 1, textAlign: 'center' }}>
        {title}
      </T>
    </Tap>
  );
}
export function Round({
  icon: Icon,
  onPress,
  label,
  inverse = false,
}: {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  inverse?: boolean;
}) {
  const c = useColors();
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: inverse ? '#ffffff24' : c.paper,
        borderColor: inverse ? '#ffffff30' : c.edge,
        borderWidth: 1,
      }}
    >
      <Icon size={21} color={inverse ? 'white' : c.ink} />
    </Tap>
  );
}
export function Tile({
  icon: Icon,
  size = 44,
  color,
  bg,
}: {
  icon: LucideIcon;
  size?: number;
  color?: string;
  bg?: string;
}) {
  const c = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: bg || c.wash,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={color || c.blue} size={size * 0.52} strokeWidth={1.95} />
    </View>
  );
}
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View
      style={[
        shadow,
        {
          borderWidth: 1,
          borderColor: c.edge,
          borderRadius: 20,
          padding: 17,
          gap: 14,
          backgroundColor: c.paper,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Header({ title, back, right }: { title: string; back?: boolean; right?: React.ReactNode }) {
  return (
    <View style={row}>
      {back && <Round label="Volver" icon={ArrowLeft} onPress={goBack} />}
      <T accessibilityRole="header" bold size={back ? 22 : 28} style={{ flex: 1 }}>
        {title}
      </T>
      {right}
    </View>
  );
}
export function goBack() {
  router.canGoBack() ? router.back() : router.replace('/');
}
export function Screen({
  children,
  title,
  back,
  right,
}: {
  children: React.ReactNode;
  title?: string;
  back?: boolean;
  right?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.bg }}
      edges={back ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
    >
      <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 36,
            width: '100%',
            maxWidth: 660,
            alignSelf: 'center',
            gap: 18,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {title && <Header title={title} back={back} right={right} />}
          {children}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
export function Section({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <View style={spaced}>
      <T size={18} bold style={{ flexShrink: 1 }}>
        {title}
      </T>
      {action && onPress && (
        <Tap style={{ paddingVertical: 8 }} onPress={onPress}>
          <T size={14} bold color={c.blue}>
            {action}
          </T>
        </Tap>
      )}
    </View>
  );
}
export function Field({ label, style, ...p }: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 7 }}>
      {label && (
        <T bold size={14}>
          {label}
        </T>
      )}
      <TextInput
        accessibilityLabel={label || p.placeholder}
        maxLength={100}
        placeholderTextColor={c.muted}
        {...p}
        style={[
          {
            borderWidth: 1,
            borderColor: c.edge,
            backgroundColor: c.paper,
            color: c.ink,
            fontSize: 16,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            minHeight: p.multiline ? 90 : 50,
            textAlignVertical: p.multiline ? 'top' : 'center',
          },
          style,
        ]}
      />
    </View>
  );
}
export function MenuRow({
  icon: Icon,
  title,
  note,
  onPress,
  tail,
}: {
  icon: LucideIcon;
  title: string;
  note?: string;
  onPress: () => void;
  tail?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <Tap style={[row, { minHeight: 54, paddingVertical: 4 }]} onPress={onPress}>
      <Tile icon={Icon} size={40} />
      <View style={{ flex: 1, gap: 3 }}>
        <T bold>{title}</T>
        {!!note && <Muted>{note}</Muted>}
      </View>
      {tail ?? <ChevronRight color={c.muted} size={19} />}
    </Tap>
  );
}
export function SwitchRow({
  title,
  value,
  onChange,
}: {
  title: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={[spaced, { minHeight: 44 }]}>
      <T style={{ flex: 1 }}>{title}</T>
      <Toggle
        accessibilityLabel={title}
        value={value}
        trackColor={{ true: '#2563EB' }}
        onValueChange={onChange}
      />
    </View>
  );
}
export function Sheet({
  title,
  visible,
  close,
  children,
}: {
  title: string;
  visible: boolean;
  close: () => void;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#02061788' }}>
        <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={close} />
        <View
          style={{
            backgroundColor: c.bg,
            padding: 20,
            paddingBottom: 34,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            maxHeight: '90%',
            width: '100%',
            maxWidth: 660,
            alignSelf: 'center',
            gap: 14,
          }}
        >
          <View style={spaced}>
            <T size={21} bold style={{ flexShrink: 1 }}>
              {title}
            </T>
            <Round label="Cerrar" icon={X} onPress={close} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingBottom: 10 }}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
export function Select({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  change: (v: string) => void;
}) {
  const c = useColors(),
    [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <T size={14} bold>
        {label}
      </T>
      <Tap
        style={[
          spaced,
          { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.edge, backgroundColor: c.paper },
        ]}
        onPress={() => setOpen(true)}
      >
        <T style={{ flexShrink: 1 }}>{options.find((o) => o.value === value)?.label || 'Seleccionar'}</T>
        <ChevronDown size={18} color={c.muted} />
      </Tap>
      <Sheet title={label} visible={open} close={() => setOpen(false)}>
        {options.map((o) => (
          <Tap
            key={o.value}
            style={[spaced, { padding: 14, backgroundColor: c.paper, borderRadius: 12 }]}
            onPress={() => {
              change(o.value);
              setOpen(false);
            }}
          >
            <T bold={o.value === value} style={{ flexShrink: 1 }}>
              {o.label}
            </T>
            {o.value === value && <Check color={c.blue} />}
          </Tap>
        ))}
      </Sheet>
    </View>
  );
}
export function DetailsFields({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  const { store } = useApp();
  return (
    <>
      <Field label="Marca" value={value.brand} onChangeText={(brand) => onChange({ ...value, brand })} />
      <Field
        label="Serie del fabricante (si está disponible)"
        value={value.manufacturer_serial ?? ''}
        autoCorrect={false}
        autoCapitalize="none"
        onChangeText={(v) => onChange({ ...value, manufacturer_serial: v || null })}
      />
      <Field label="Modelo" value={value.model} onChangeText={(model) => onChange({ ...value, model })} />
      <Select
        label="Equipo de destino"
        value={value.destination_device_id || ''}
        options={[
          { label: 'Sin asignar', value: '' },
          ...store
            .destinations()
            .filter((o) => o.active || o.id === value.destination_device_id)
            .map((o) => ({ value: o.id, label: o.name })),
        ]}
        change={(id) => onChange({ ...value, destination_device_id: id || null })}
      />
      <Select
        label="Estado"
        value={value.status}
        options={states.map((v) => ({ value: v, label: v }))}
        change={(status) => onChange({ ...value, status: status as Draft['status'] })}
      />
      <Field
        label="Observaciones"
        multiline
        maxLength={2000}
        value={value.observations}
        onChangeText={(observations) => onChange({ ...value, observations })}
      />
    </>
  );
}
export function CopyButton({ serial, small }: { serial: string; small?: boolean }) {
  const [copied, setCopied] = useState(false),
    c = useColors(),
    Icon = copied ? Check : Copy;
  const copy = () =>
    attempt(async () => {
      await Clipboard.setStringAsync(serial);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  return small ? (
    <Tap label="Copiar número de serie" style={{ padding: 12 }} onPress={copy}>
      <Icon color={copied ? c.green : c.blue} size={19} />
    </Tap>
  ) : (
    <Btn title={copied ? 'Número copiado' : 'Copiar número de serie'} onPress={copy} icon={Icon} />
  );
}
export const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString('es-CL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
export function Entry({ r }: { r: Summary }) {
  const c = useColors();
  return (
    <View style={[row, { paddingVertical: 8, gap: 4 }]}>
      <Tap
        onPress={() => router.push({ pathname: '/registro', params: { id: r.id } })}
        style={[row, { flex: 1, minHeight: 54 }]}
      >
        <Tile icon={icons[r.icon]} />
        <View style={{ flex: 1, gap: 3 }}>
          <T bold numberOfLines={1} ellipsizeMode="middle">
            {r.generated_serial}
          </T>
          <T size={13} numberOfLines={1} color={c.muted}>
            {r.category} · {r.brand || r.barcode}
          </T>
          <T size={12} color={r.sync_status === 'conflict' ? c.red : c.muted}>
            {dateLabel(r.created_at)}
            {r.sync_status === 'conflict' ? ' · Conflicto' : ''}
          </T>
        </View>
      </Tap>
      <CopyButton small serial={r.generated_serial} />
    </View>
  );
}
export function shareRecord(r: Registration, name: string, destination?: string) {
  return attempt(() =>
    Share.share({
      message: [
        r.generated_serial,
        [name, r.brand, r.model].filter(Boolean).join(' '),
        'Código de barras ' + r.barcode,
        r.manufacturer_serial && 'Serie del fabricante ' + r.manufacturer_serial,
        destination && 'Destino ' + destination,
        r.status,
        dateLabel(r.created_at),
        r.observations,
      ]
        .filter(Boolean)
        .join('\n'),
    }),
  );
}
