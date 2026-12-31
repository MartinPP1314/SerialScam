import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Provider, useApp } from '@/state';
import { useColors } from '@/ui';
import { Privacy } from '@/Privacy';
import { noticeId } from '@/core/privacy';
import { attempt } from '@/state';
function Root() {
  const { store, changed } = useApp();
  const dark = !!useApp().prefs.dark_mode,
    c = useColors();
  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {store.meta('noticeSeen') !== noticeId ? (
        <Privacy
          onContinue={() =>
            void attempt(() => {
              store.setMeta('noticeSeen', noticeId);
              changed();
            })
          }
        />
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="camara" options={{ animation: 'fade' }} />
        </Stack>
      )}
    </ThemeProvider>
  );
}
export default function Layout() {
  return (
    <Provider>
      <Root />
    </Provider>
  );
}
