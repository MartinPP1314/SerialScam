import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { MonitorSmartphone, Plus } from 'lucide-react-native';
import { useApp, attempt } from '@/state';
import { type Category, type Destination, initial } from '@/core/model';
import {
  Screen,
  T,
  Btn,
  Card,
  Tap,
  Tile,
  MenuRow,
  SwitchRow,
  Field,
  Sheet,
  Muted,
  useColors,
  icons,
  row,
} from '@/ui';
export default function Admin() {
  const { store, changed } = useApp(),
    c = useColors();
  const [dest, setDest] = useState(useLocalSearchParams().tipo === 'destinos');
  const [open, show] = useState(false),
    [id, setId] = useState<string>();
  const [name, setName] = useState(''),
    [extra, setExtra] = useState(''),
    [active, activate] = useState(true),
    [icon, setIcon] = useState<Category['icon']>('box');
  const [term, search] = useState('');
  const list = (dest ? store.destinations() : store.categories()).filter((o) =>
    o.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  function edit(item?: Category | Destination) {
    setId(item?.id);
    setName(item?.name || '');
    setExtra(item ? ('prefix' in item ? item.prefix : item.description) : '');
    setIcon(item && 'icon' in item ? item.icon : 'box');
    activate(item ? !!item.active : true);
    show(true);
  }
  function save() {
    const flag = active ? (1 as const) : (0 as const);
    if (dest) store.saveDestination({ name, description: extra, active: flag }, id);
    else store.saveCategory({ name, icon, prefix: extra.trim().toUpperCase(), active: flag }, id);
    changed();
    show(false);
  }
  const what = dest ? 'equipo de destino' : 'categoría';
  return (
    <Screen back title="Dispositivos">
      <View style={[row, { gap: 6 }]}>
        {['Categorías', 'Destinos'].map((label, i) => (
          <Btn
            key={label}
            title={label}
            style={{ flex: 1 }}
            kind={!!i === dest ? 'primary' : 'soft'}
            onPress={() => setDest(!!i)}
          />
        ))}
      </View>
      <Muted>
        {dest
          ? 'Indica dónde se usará cada serie. Puedes asociar un equipo antes o después del escaneo.'
          : 'Personaliza los prefijos de las próximas series. Desactivar una categoría conserva su historial.'}
      </Muted>
      <Field placeholder="Buscar por nombre" value={term} onChangeText={search} />
      <Btn icon={Plus} title={'Agregar ' + what} onPress={() => edit()} />
      <Card style={{ gap: 8 }}>
        {list.length ? (
          list.map((o) => (
            <MenuRow
              key={o.id}
              title={o.name}
              note={
                ('prefix' in o ? 'Prefijo ' + o.prefix : o.description || 'Destino') +
                (o.active ? '' : ' · Inactivo')
              }
              icon={'icon' in o ? icons[o.icon] : MonitorSmartphone}
              onPress={() => edit(o)}
            />
          ))
        ) : (
          <Muted>Aún no hay equipos de destino.</Muted>
        )}
      </Card>
      <Sheet title={(id ? 'Editar ' : 'Agregar ') + what} visible={open} close={() => show(false)}>
        <Field label="Nombre" maxLength={90} value={name} onChangeText={setName} />
        <Field
          label={dest ? 'Descripción' : 'Prefijo (1 a 10 letras o números)'}
          value={extra}
          autoCapitalize={dest ? 'sentences' : 'characters'}
          autoCorrect={false}
          maxLength={dest ? 500 : 10}
          onChangeText={(s) => setExtra(dest ? s : s.toUpperCase())}
        />
        {!dest && (
          <>
            <T bold>Icono</T>
            <View style={[row, { flexWrap: 'wrap', gap: 7 }]}>
              {initial.map(([label, , key]) => (
                <Tap label={label} onPress={() => setIcon(key)} key={key}>
                  <Tile
                    icon={icons[key]}
                    size={48}
                    color={icon === key ? 'white' : c.blue}
                    bg={icon === key ? '#2563EB' : c.wash}
                  />
                </Tap>
              ))}
            </View>
          </>
        )}
        <SwitchRow title="Disponible para escanear" value={active} onChange={activate} />
        <Btn
          title="Guardar cambios"
          disabled={!name.trim() || (!dest && !/^[A-Z0-9]{1,10}$/.test(extra))}
          onPress={() => void attempt(save)}
        />
      </Sheet>
    </Screen>
  );
}
