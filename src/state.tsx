import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import type { Session } from '@supabase/supabase-js';
import { noticeId } from './core/privacy';
import { openStore } from './data/database';
import { createCloud, remote, cloudAvailable } from './data/cloud';
import { synchronize } from './core/sync';
import { type Draft, emptyDraft, InputError, friendly } from './core/model';

function start() {
  try {
    const store = openStore();
    if (store.meta('cloudPermission') !== noticeId || !cloudAvailable) {
      store.db.execSync("DELETE FROM metadata WHERE key LIKE 'auth:%' OR key='cloudPermission'");
      store.changeSettings({ auto_sync: 0 });
    }
    return { store, cloud: createCloud(store) };
  } catch (error) {
    return {
      error: String(error).includes('SQLCipher')
        ? 'Esta instalación no admite la base cifrada. Usa la compilación nativa de SerialScan.'
        : 'No se pudo abrir el inventario cifrado. Desbloquea el teléfono y vuelve a abrir la aplicación. Conserva los datos de la aplicación.',
    };
  }
}
let runtime: ReturnType<typeof start> | undefined;
type Runtime = Required<Pick<Extract<ReturnType<typeof start>, { store: unknown }>, 'store' | 'cloud'>>;
function useModel({ store, cloud: initialCloud }: Runtime) {
  const [cloud, setCloud] = useState(initialCloud);
  const authenticating = useRef(false);
  function enableCloud() {
    if (!cloudAvailable || cloud) return;
    store.setMeta('cloudPermission', noticeId);
    const client = createCloud(store);
    if (!client) {
      store.setMeta('cloudPermission', '');
      throw new InputError('Revisa la configuración de la nube.');
    }
    setCloud(client);
  }
  function disableCloud() {
    if (busy.current || authenticating.current) throw new InputError('Espera a que finalice la operación.');
    clearTimeout(timer.current);
    store.db.withTransactionSync(() => {
      store.db.execSync("DELETE FROM metadata WHERE key LIKE 'auth:%' OR key='cloudPermission'");
      store.changeSettings({ auto_sync: 0 });
    });
    void cloud?.auth.stopAutoRefresh();
    setSession(null);
    setCloud(null);
    setMessage('');
  }
  const [version, refresh] = React.useReducer((n: number) => n + 1, 0);
  const [draft, setDraft] = useState<Draft>(() => {
    const last = store.meta('lastCategory');
    return {
      ...emptyDraft,
      category_id: last && store.get<import('./core/model').Category>('categories', last)?.active ? last : '',
    };
  });
  const [session, setSession] = useState<Session | null>(null);
  const [syncing, setSyncing] = useState(false),
    [message, setMessage] = useState('');
  const [online, setOnline] = useState(false);
  const busy = useRef(false);
  const retry = useRef({ after: 0, failures: 0 });
  const prefs = store.settings();
  const sync = useCallback(
    async (automatic = false) => {
      if (automatic && retry.current.after > Date.now()) return;
      if (
        !cloud ||
        !session ||
        busy.current ||
        store.meta('cloudPermission') !== noticeId ||
        (automatic && !store.settings().auto_sync)
      )
        return;
      busy.current = true;
      setSyncing(true);
      setMessage('');
      try {
        await synchronize(store, remote(cloud, session.user.id));
        retry.current = { after: 0, failures: 0 };
      } catch (e) {
        retry.current.failures += 1;
        retry.current.after =
          Date.now() + Math.min(300000, 5000 * 2 ** Math.min(6, retry.current.failures - 1));
        setMessage(
          e instanceof InputError
            ? e.message
            : 'No se pudo sincronizar. Revisa tu conexión, sesión y configuración de Supabase. Los cambios siguen en el teléfono.',
        );
      } finally {
        busy.current = false;
        setSyncing(false);
        refresh();
      }
    },
    [store, cloud, session],
  );
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const changed = useCallback(() => {
    refresh();
    clearTimeout(timer.current);
    if (store.settings().auto_sync && online) timer.current = setTimeout(() => void sync(true), 900);
  }, [sync, online, store]);
  useEffect(() => {
    if (!cloud) return;
    const { data } = cloud.auth.onAuthStateChange((_event, s) => {
      if (s && store.meta('owner') !== s.user.id) {
        setSession(null);
        return;
      }
      setSession(s);
      if (!s) setMessage('');
    });
    return () => data.subscription.unsubscribe();
  }, [cloud, store]);
  useEffect(
    () => NetInfo.addEventListener((n) => setOnline(!!n.isConnected && n.isInternetReachable !== false)),
    [],
  );
  useEffect(() => {
    const foreground = () => {
      refresh();
      if (online && store.settings().auto_sync) void sync(true);
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        cloud?.auth.startAutoRefresh();
        foreground();
      } else cloud?.auth.stopAutoRefresh();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') foreground();
    }, 60000);
    if (online && prefs.auto_sync) void sync(true);
    return () => {
      clearInterval(interval);
      clearTimeout(timer.current);
      sub.remove();
    };
  }, [cloud, store, sync, online, prefs.auto_sync]);
  async function login(email: string, password: string, signup: boolean) {
    if (!cloud || authenticating.current || store.meta('cloudPermission') !== noticeId) return;
    authenticating.current = true;
    try {
      if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6)
        throw new InputError('Revisa el correo y la contraseña de al menos 6 caracteres.');
      const result = signup
        ? await cloud.auth.signUp({ email, password })
        : await cloud.auth.signInWithPassword({ email, password });
      if (result.error)
        throw new InputError(
          signup
            ? 'No se pudo crear la cuenta. Revisa tu correo, contraseña y conexión.'
            : 'Revisa tus credenciales, la confirmación de correo y la conexión.',
        );
      const s = result.data.session;
      if (!s) {
        Alert.alert('Revisa tu correo', 'Confirma la cuenta y luego inicia sesión.');
        return;
      }
      if (store.meta('owner') && store.meta('owner') !== s.user.id) {
        await cloud.auth.signOut({ scope: 'local' });
        throw new InputError('Este inventario ya está vinculado a otra cuenta. Usa la cuenta original.');
      }
      store.setMeta('owner', s.user.id);
      setSession(s);
    } finally {
      authenticating.current = false;
    }
  }
  return {
    enableCloud,
    disableCloud,
    store,
    cloud,
    session,
    sync,
    syncing,
    online,
    message,
    login,
    changed,
    version,
    prefs,
    draft,
    setDraft,
  };
}
const Context = createContext<ReturnType<typeof useModel> | null>(null);
function Ready({ value, children }: { value: Runtime; children: React.ReactNode }) {
  const model = useModel(value);
  return <Context.Provider value={model}>{children}</Context.Provider>;
}
export function Provider({ children }: { children: React.ReactNode }) {
  runtime ??= start();
  if (!runtime.store)
    return (
      <View style={{ flex: 1, padding: 32, justifyContent: 'center' }}>
        <Text style={{ fontSize: 18 }}>{runtime.error}</Text>
      </View>
    );
  return <Ready value={runtime}>{children}</Ready>;
}
export function useApp() {
  return useContext(Context)!;
}
export async function attempt(work: () => unknown) {
  try {
    await work();
  } catch (e) {
    Alert.alert('No se pudo completar', friendly(e));
  }
}
export function confirm(
  title: string,
  detail: string,
  action: string,
  work: () => unknown,
  destructive = false,
) {
  Alert.alert(title, detail, [
    { text: 'Cancelar', style: 'cancel' },
    { text: action, onPress: () => void attempt(work), style: destructive ? 'destructive' : 'default' },
  ]);
}
