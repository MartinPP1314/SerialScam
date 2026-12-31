import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { CalendarRange, ChartColumn, ChevronRight, X } from 'lucide-react-native';
import type { Store } from '@/core/store';
import { friendly, type Filter } from '@/core/model';
import { useApp } from '@/state';
import { DateRange, validRange } from '@/DateRange';
import {
  Screen,
  Card,
  Btn,
  T,
  Muted,
  Tap,
  Tile,
  Entry,
  Section,
  Sheet,
  Round,
  useColors,
  spaced,
  row,
} from '@/ui';
import { useIsFocused } from '@react-navigation/native';

export default function Stats() {
  const { store, version, session } = useApp(),
    c = useColors(),
    focused = useIsFocused();
  const [filter, set] = useState<Filter>({}),
    [draft, dates] = useState<Filter>({}),
    [open, show] = useState(false);
  const [data, update] = useState<Awaited<ReturnType<Store['statistics']>>>(),
    [error, fail] = useState('');
  useEffect(() => {
    if (!focused) return;
    let current = true;
    fail('');
    update(undefined);
    store
      .statistics(filter)
      .then((r) => {
        if (current) update(r);
      })
      .catch((e) => {
        if (current) fail(friendly(e));
      });
    return () => {
      current = false;
    };
  }, [store, version, filter, focused]);
  const labels = new Map(store.categories().map((o) => [o.id, o.name]));
  const range =
    filter.from || filter.to ? [filter.from || 'Inicio', filter.to || 'Hoy'].join(' → ') : 'Todo el período';
  return (
    <Screen
      title="Estadísticas"
      right={
        <Round
          label="Filtrar fechas"
          icon={CalendarRange}
          onPress={() => {
            dates(filter);
            show(true);
          }}
        />
      }
    >
      <Tap
        onPress={() => {
          dates(filter);
          show(true);
        }}
        style={spaced}
      >
        <T color={c.blue} bold>
          {range}
        </T>
        <ChevronRight size={18} color={c.blue} />
      </Tap>
      {filter.category && (
        <Btn
          title={labels.get(filter.category) || 'Todas las categorías'}
          icon={X}
          kind="soft"
          onPress={() => set({ ...filter, category: '' })}
        />
      )}
      {error ? (
        <T color={c.red}>{error}</T>
      ) : !data ? (
        <ActivityIndicator color={c.blue} />
      ) : (
        <>
          <Card style={{ backgroundColor: '#1856CD', borderColor: '#1856CD', gap: 12 }}>
            <View style={spaced}>
              <View style={{ flex: 1 }}>
                <T color="#DBEAFE" bold>
                  Dispositivos registrados
                </T>
                <T size={42} color="white" bold>
                  {data.total.toLocaleString('es-CL')}
                </T>
              </View>
              <Tile icon={ChartColumn} bg="#FFFFFF24" color="white" size={52} />
            </View>
            <View style={[spaced, { borderTopWidth: 1, borderTopColor: '#FFFFFF42', paddingTop: 12 }]}>
              {(
                [
                  ['Hoy', data.today],
                  ['Esta semana', data.week],
                  ['Este mes', data.month],
                ] as const
              ).map(([label, n]) => (
                <View key={label} style={{ flex: 1 }}>
                  <T size={22} bold color="white">
                    {n}
                  </T>
                  <T color="#E0EDFF" size={13}>
                    {label}
                  </T>
                </View>
              ))}
            </View>
          </Card>
          <View style={[row, { alignItems: 'stretch' }]}>
            <Card style={{ flex: 1, gap: 4 }}>
              <T color={c.blue} size={26} bold>
                {data.duplicates}
              </T>
              <Muted>Intentos de duplicación</Muted>
            </Card>
            <Card style={{ flex: 1, gap: 4 }}>
              <T color={c.blue} size={26} bold>
                {data.pending}
              </T>
              <Muted>{session ? 'Pendientes de sincronizar' : 'Sin sincronizar · Local'}</Muted>
            </Card>
          </View>
          <Section title="Por categoría" />
          <Card>
            {!data.groups.length ? (
              <Muted>No hay registros en este intervalo.</Muted>
            ) : (
              <>
                <Muted>Toca una barra para filtrar los registros y las cifras.</Muted>
                {data.groups.map(({ category_id: id, n }) => (
                  <Tap
                    key={id}
                    onPress={() => set({ ...filter, category: filter.category === id ? '' : id })}
                    style={{ gap: 8, paddingVertical: 5 }}
                  >
                    <View style={spaced}>
                      <T bold style={{ flexShrink: 1 }}>
                        {labels.get(id)}
                      </T>
                      <T bold color={c.blue}>
                        {n} · {Math.round((n * 100) / data.total)} %
                      </T>
                    </View>
                    <View style={{ backgroundColor: c.wash, borderRadius: 6, height: 10 }}>
                      <View
                        style={{
                          width: `${(n * 100) / data.total}%`,
                          minWidth: 5,
                          height: 10,
                          borderRadius: 6,
                          backgroundColor: c.blue,
                        }}
                      />
                    </View>
                  </Tap>
                ))}
              </>
            )}
          </Card>
          {!!data.last.length && (
            <>
              <Section title="Últimos registros" />
              <Card style={{ gap: 0 }}>
                {data.last.map((r) => (
                  <Entry r={r} key={r.id} />
                ))}
              </Card>
            </>
          )}
          <Muted>
            Las cifras excluyen la papelera. La semana comienza el lunes. Los intentos se cuentan en este
            teléfono desde la actualización.
          </Muted>
        </>
      )}
      <Sheet title="Período" visible={open} close={() => show(false)}>
        <DateRange value={draft} change={dates} />
        <Btn
          disabled={!validRange(draft)}
          title="Aplicar"
          onPress={() => {
            set(draft);
            show(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}
