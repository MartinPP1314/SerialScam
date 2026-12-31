import React, { useRef, useEffect, useState } from 'react';
import { FlatList, ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Download,
  Square,
  SquareCheck,
  FileSpreadsheet,
  FileText,
  Filter as Funnel,
  Search,
  Trash2,
  Undo2,
  X,
} from 'lucide-react-native';
import { useApp, attempt } from '@/state';
import { useIsFocused } from '@react-navigation/native';
import { DateRange, validRange } from '@/DateRange';
import type { Summary } from '@/core/store';
import { states, friendly, type Filter } from '@/core/model';
import { type Extension, exportFile } from '@/data/files';
import {
  Header,
  Field,
  T,
  Muted,
  Btn,
  Select,
  Round,
  SwitchRow,
  Sheet,
  Entry,
  Tile,
  row,
  spaced,
  useColors,
} from '@/ui';

export default function History() {
  const { store, version } = useApp(),
    c = useColors();
  const [f, set] = useState<Filter>({}),
    [filtering, filters] = useState(false),
    [exporting, exportsOpen] = useState(false);
  const [rows, display] = useState<Summary[]>([]),
    [total, updateTotal] = useState(0),
    [loading, wait] = useState(false);
  const [checked, selection] = useState<string[]>([]),
    [selecting, select] = useState(false);
  const [error, fail] = useState(''),
    [sending, send] = useState(false);
  const sequence = useRef(0),
    focused = useIsFocused();
  const active = f.category || f.from || f.to || f.status || f.recent || f.pending || f.order;
  const count = selecting ? checked.length : total;
  function load(offset = 0) {
    const request = ++sequence.current;
    wait(true);
    fail('');
    store
      .page(f, 80, offset)
      .then((result) => {
        if (request !== sequence.current) return;
        display((prev) => (offset ? [...prev, ...result.rows] : result.rows));
        updateTotal(result.total);
      })
      .catch((e) => {
        if (request === sequence.current) fail(friendly(e));
      })
      .finally(() => {
        if (request === sequence.current) wait(false);
      });
  }
  useEffect(() => {
    if (!focused) return;
    wait(true);
    const timer = setTimeout(() => load(), f.query ? 150 : 0);
    return () => {
      clearTimeout(timer);
      sequence.current++;
    };
  }, [f, version, focused]);
  useEffect(() => {
    selection([]);
    select(false);
  }, [f]);
  function download(ext: Extension) {
    exportsOpen(false);
    send(true);
    setTimeout(
      () =>
        void attempt(async () => {
          try {
            const all = (await store.page(f)).rows;
            const ids = new Set(checked);
            await exportFile(store, selecting ? all.filter((r) => ids.has(r.id)) : all, ext);
          } finally {
            send(false);
          }
        }),
      400,
    );
  }
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: c.bg, flex: 1 }}>
      <View
        style={{
          width: '100%',
          maxWidth: 660,
          alignSelf: 'center',
          flex: 1,
          paddingHorizontal: 20,
          paddingTop: 16,
          gap: 14,
        }}
      >
        <Header
          title={f.trash ? 'Papelera' : 'Historial'}
          right={
            <View style={row}>
              <Round
                label={f.trash ? 'Volver al historial' : 'Papelera'}
                icon={f.trash ? Undo2 : Trash2}
                onPress={() => set({ trash: !f.trash })}
              />
              {sending || loading ? (
                <ActivityIndicator color={c.blue} />
              ) : (
                <Round label="Exportar" icon={Download} onPress={() => exportsOpen(true)} />
              )}
            </View>
          }
        />
        <View style={row}>
          <View style={{ flex: 1 }}>
            <Field
              value={f.query || ''}
              placeholder="Buscar serie, código, marca…"
              autoCorrect={false}
              maxLength={4096}
              onChangeText={(query) => set({ ...f, query })}
            />
          </View>
          <Round label="Filtrar registros" icon={Funnel} onPress={() => filters(true)} />
        </View>
        <View style={[spaced, { flexWrap: 'wrap' }]}>
          <Muted>
            {total} {total === 1 ? 'registro' : 'registros'}
            {active ? ' · Con filtros' : ''}
          </Muted>
          {!!total && (
            <Btn
              title={selecting ? checked.length + ' · Salir' : 'Seleccionar'}
              kind="plain"
              style={{ paddingHorizontal: 0, minHeight: 40 }}
              onPress={() => {
                select(!selecting);
                selection([]);
              }}
            />
          )}
          {!!(active || f.query) && (
            <Btn
              style={{ minHeight: 36, paddingVertical: 4 }}
              title="Limpiar"
              icon={X}
              kind="plain"
              onPress={() => set({ trash: f.trash })}
            />
          )}
        </View>
        {!!error && <T color={c.red}>{error}</T>}
        <FlatList
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && rows.length < total && rows.length > 0) load(rows.length);
          }}
          data={rows}
          contentContainerStyle={{ paddingBottom: 28 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => (
            <View style={{ borderBottomColor: c.edge, borderBottomWidth: 1, paddingVertical: 4 }}>
              <View style={row}>
                {selecting && (
                  <Round
                    label={(checked.includes(item.id) ? 'Quitar ' : 'Seleccionar ') + item.generated_serial}
                    icon={checked.includes(item.id) ? SquareCheck : Square}
                    onPress={() =>
                      selection((ids) =>
                        ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id],
                      )
                    }
                  />
                )}
                <View style={{ flex: 1 }}>
                  <Entry r={item} />
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            loading ? null : (
              <View style={{ alignItems: 'center', gap: 12, paddingTop: 64 }}>
                <Tile icon={f.trash ? Trash2 : Search} size={64} />
                <T bold size={18}>
                  {active || f.query ? 'Sin coincidencias' : f.trash ? 'Papelera vacía' : 'Sin registros'}
                </T>
                <Muted>
                  {active || f.query
                    ? 'Prueba con otra búsqueda o limpia los filtros.'
                    : f.trash
                      ? 'Aquí verás los registros eliminados.'
                      : 'Tus dispositivos aparecerán aquí al escanear.'}
                </Muted>
              </View>
            )
          }
        />
      </View>
      <Sheet title="Filtros" visible={filtering} close={() => filters(false)}>
        <DateRange value={f} change={set} />
        <Select
          label="Orden"
          value={f.order || 'newest'}
          options={[
            { label: 'Más recientes', value: 'newest' },
            { label: 'Más antiguos', value: 'oldest' },
            { label: 'Serie interna', value: 'serial' },
            { label: 'Dispositivo', value: 'device' },
          ]}
          change={(order) => set({ ...f, order: order as Filter['order'] })}
        />
        <Select
          label="Categoría"
          value={f.category || ''}
          options={[
            { label: 'Todas', value: '' },
            ...store.categories().map((o) => ({ value: o.id, label: o.name })),
          ]}
          change={(category) => set({ ...f, category })}
        />
        <Select
          label="Estado"
          value={f.status || ''}
          options={[{ label: 'Todos', value: '' }, ...states.map((v) => ({ value: v, label: v }))]}
          change={(status) => set({ ...f, status })}
        />
        <SwitchRow
          title="Últimos siete días"
          value={!!f.recent}
          onChange={(recent) => set({ ...f, recent })}
        />
        <SwitchRow
          title="Pendientes de sincronización"
          value={!!f.pending}
          onChange={(pending) => set({ ...f, pending })}
        />
        <Btn
          title={'Ver resultados (' + total + ')'}
          disabled={!validRange(f)}
          onPress={() => filters(false)}
        />
        <Btn title="Limpiar filtros" kind="plain" onPress={() => set({ trash: f.trash, query: f.query })} />
      </Sheet>
      <Sheet title="Exportar registros" visible={exporting} close={() => exportsOpen(false)}>
        <Muted>
          {count
            ? 'Se incluyen los ' +
              count +
              ' registros. Solo JSON incluye fotografías, categorías, destinos y preferencias. El archivo no estará cifrado.'
            : selecting
              ? 'Selecciona al menos un registro.'
              : 'No hay registros en esta vista.'}
        </Muted>
        {(['xlsx', 'csv', 'pdf', 'json'] as const).map((ext) => (
          <Btn
            key={ext}
            icon={ext === 'pdf' ? FileText : FileSpreadsheet}
            disabled={!count || sending || loading}
            title={ext === 'xlsx' ? 'Excel (.xlsx)' : ext.toUpperCase()}
            kind="soft"
            onPress={() => download(ext)}
          />
        ))}
      </Sheet>
    </SafeAreaView>
  );
}
