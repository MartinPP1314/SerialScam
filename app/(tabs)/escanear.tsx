import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, SlidersHorizontal, Plus, SquarePen } from 'lucide-react-native';
import { useApp, attempt } from '@/state';
import {
  Screen,
  Field,
  SwitchRow,
  Tap,
  Tile,
  T,
  Btn,
  Round,
  Muted,
  Sheet,
  DetailsFields,
  useColors,
  icons,
  shadow,
  row,
} from '@/ui';
import { emptyDraft } from '@/core/model';
export default function Choose() {
  const { store, draft, setDraft, prefs, changed } = useApp(),
    c = useColors();
  const [open, setOpen] = useState(false),
    [temp, setTemp] = useState(draft);
  const [term, search] = useState('');
  const last = store.meta('lastCategory');
  const cats = store
    .categories()
    .filter((o) => o.active && (o.name + ' ' + o.prefix).toLowerCase().includes(term.trim().toLowerCase()))
    .sort((a, b) => Number(b.id === last) - Number(a.id === last));
  function choose(id: string) {
    void attempt(() => {
      store.setMeta('lastCategory', id);
      setDraft({ ...draft, category_id: id });
      router.push('/camara');
    });
  }
  const description = [
    draft.brand,
    draft.model,
    draft.manufacturer_serial,
    store.destinations().find((o) => o.id === draft.destination_device_id)?.name,
    draft.observations,
    draft.status !== 'Registrado' && draft.status,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Screen
      title="Escanear"
      right={
        <Round
          label="Administrar dispositivos"
          icon={SlidersHorizontal}
          onPress={() => router.push('/dispositivos')}
        />
      }
    >
      <View style={{ gap: 4 }}>
        <T size={20} bold>
          ¿Qué vas a registrar?
        </T>
        <Muted>Selecciona el tipo de dispositivo para abrir la cámara.</Muted>
      </View>
      <Tap
        onPress={() => {
          setTemp(draft);
          setOpen(true);
        }}
        style={[row, { backgroundColor: c.wash, borderRadius: 16, padding: 15 }]}
      >
        <SquarePen color={c.blue} size={21} />
        <View style={{ flex: 1, gap: 3 }}>
          <T color={c.blue} bold>
            Marca, modelo, serie y destino
          </T>
          <T size={13} color={c.muted} numberOfLines={1}>
            {description || 'Opcional · Puedes completarlo después'}
          </T>
        </View>
        <ChevronRight size={18} color={c.blue} />
      </Tap>
      <SwitchRow
        title="Escaneo continuo"
        value={!!prefs.continuous}
        onChange={(v) =>
          void attempt(() => {
            store.changeSettings({ continuous: v ? 1 : 0 });
            changed();
          })
        }
      />
      <Field placeholder="Buscar dispositivo o prefijo" value={term} onChangeText={search} />
      {!cats.length && <Muted>Sin categorías coincidentes.</Muted>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
        {cats.map((cat) => (
          <Tap
            key={cat.id}
            style={{
              ...shadow,
              width: '48%',
              backgroundColor: c.paper,
              borderRadius: 18,
              padding: 14,
              borderWidth: 1,
              borderColor: c.edge,
              gap: 10,
            }}
            onPress={() => choose(cat.id)}
          >
            <View style={[row, { justifyContent: 'space-between' }]}>
              <Tile icon={icons[cat.icon]} />
              <T size={12} bold color={c.muted} style={{ flexShrink: 1 }}>
                {cat.id === last ? 'Último · ' : ''}
                {cat.prefix}
              </T>
            </View>
            <T bold>{cat.name}</T>
          </Tap>
        ))}
      </View>
      <Btn
        title="Administrar dispositivos"
        icon={Plus}
        kind="plain"
        onPress={() => router.push('/dispositivos')}
      />
      <Sheet visible={open} title="Datos opcionales" close={() => setOpen(false)}>
        <DetailsFields value={temp} onChange={setTemp} />
        <Btn
          title="Aplicar al escaneo"
          onPress={() => {
            setDraft(temp);
            setOpen(false);
          }}
        />
        <Btn title="Limpiar datos" kind="plain" onPress={() => setTemp(emptyDraft)} />
      </Sheet>
    </Screen>
  );
}
