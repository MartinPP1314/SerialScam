import React from 'react';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { ChartColumn, History, House, ScanBarcode, Settings2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/ui';
const tabs = [
  ['index', 'Inicio', House],
  ['escanear', 'Escanear', ScanBarcode],
  ['historial', 'Historial', History],
  ['estadisticas', 'Estadísticas', ChartColumn],
  ['ajustes', 'Ajustes', Settings2],
] as const;
export default function Layout() {
  const c = useColors(),
    bottom = useSafeAreaInsets().bottom;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: c.blue,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          height: 74 + bottom,
          backgroundColor: c.paper,
          paddingTop: 8,
          paddingBottom: bottom + 8,
          borderTopColor: c.edge,
          shadowColor: '#123064',
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -4 },
          elevation: 10,
        },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 10, marginTop: 3 },
      }}
    >
      {tabs.map(([name, title, Icon]) => (
        <Tabs.Screen
          name={name}
          key={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) =>
              name === 'escanear' ? (
                <View
                  style={{
                    width: 60,
                    height: 55,
                    borderRadius: 20,
                    marginTop: -17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#2563EB',
                    borderColor: c.paper,
                    borderWidth: 3,
                  }}
                >
                  <Icon color="white" size={29} />
                </View>
              ) : (
                <Icon size={24} color={color} strokeWidth={focused ? 2.5 : 2} />
              ),
          }}
        />
      ))}
    </Tabs>
  );
}
