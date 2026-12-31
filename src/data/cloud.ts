import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Store } from '../core/store';
import type { Remote } from '../core/sync';
import { InputError, type Row } from '../core/model';

import { canConnect, cloudUrl, cloudKey, noticeId } from '../core/privacy';
import { isNext } from './engine';
export const cloudAvailable = canConnect && !isNext;
export function createCloud(store: Store) {
  if (!cloudAvailable || !cloudUrl || !cloudKey || store.meta('cloudPermission') !== noticeId) return null;
  // Session is persisted inside the encrypted database and omitted from portable backups.
  try {
    return createClient(cloudUrl, cloudKey, {
      auth: {
        persistSession: true,
        detectSessionInUrl: false,
        autoRefreshToken: true,
        storage: {
          getItem: (k) => store.meta('auth:' + k) ?? null,
          setItem: (k, v) => {
            if (store.meta('cloudPermission') === noticeId) store.setMeta('auth:' + k, v);
          },
          removeItem: (k) => {
            store.db.runSync('DELETE FROM metadata WHERE key=?', 'auth:' + k);
          },
        },
      },
    });
  } catch {
    return null;
  }
}
export function remote(client: SupabaseClient, user: string): Remote {
  function owned(value: unknown) {
    if (!value || typeof value !== 'object' || !('owner_id' in value) || value.owner_id !== user)
      throw new InputError('Respuesta de otra cuenta. Revisa la sesión.');
    return value as unknown as Row;
  }
  return {
    user,
    async reserve(year) {
      const { data, error } = await client.rpc('reserve_serials', { p_year: year }).single();
      if (error) throw error;
      return data as { first_number: number; last_number: number };
    },
    async changes(kind, cursor) {
      const { data, error } = await client
        .from(kind)
        .select('*')
        .eq('owner_id', user)
        .gt('rev', cursor)
        .order('rev')
        .limit(kind === 'registrations' ? 6 : 100);
      if (error) throw error;
      return data.map(owned);
    },
    async save(kind, local) {
      const { rev, sync_status, ...values } = local;
      const payload: Record<string, unknown> = { ...values, owner_id: user };
      const request =
        rev === 0
          ? client.from(kind).insert(payload)
          : client.from(kind).update(payload).eq('owner_id', user).eq('id', local.id).eq('rev', rev);
      const { data, error } = await request.select().maybeSingle();
      if (error && error.code !== '23505') throw error;
      if (data) return owned(data);
      const current = await client
        .from(kind)
        .select('*')
        .eq('owner_id', user)
        .eq('id', local.id)
        .maybeSingle();
      if (current.error) throw current.error;
      if (!current.data)
        throw new InputError('La serie ya existe en la nube. El original local sigue pendiente.');
      return owned(current.data);
    },
  };
}
