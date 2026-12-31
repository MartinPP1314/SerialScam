import React from 'react';
import { View } from 'react-native';
import { localDay, type Filter } from './core/model';
import { Field, Muted, row, Btn } from './ui';
export function validRange({ from, to }: Filter) {
  const valid = (v?: string) =>
    !v || (/^\d{4}-\d\d-\d\d$/.test(v) && localDay(new Date(v + 'T12:00:00')) === v);
  return valid(from) && valid(to) && (!from || !to || from <= to);
}
export function DateRange({ value, change }: { value: Filter; change: (f: Filter) => void }) {
  return (
    <>
      <View style={row}>
        {(['from', 'to'] as const).map((k) => (
          <View key={k} style={{ flex: 1 }}>
            <Field
              label={k === 'from' ? 'Desde' : 'Hasta'}
              placeholder="AAAA-MM-DD"
              maxLength={10}
              autoCorrect={false}
              value={value[k] || ''}
              onChangeText={(v) => change({ ...value, [k]: v })}
            />
          </View>
        ))}
      </View>
      {!validRange(value) && <Muted>Revisa las fechas y el orden del intervalo.</Muted>}
      <View style={row}>
        <Btn
          title="Hoy"
          style={{ flex: 1 }}
          kind="soft"
          onPress={() => change({ ...value, from: localDay(), to: localDay() })}
        />
        <Btn
          title="Todo el período"
          style={{ flex: 1 }}
          kind="plain"
          onPress={() => change({ ...value, from: '', to: '' })}
        />
      </View>
    </>
  );
}
