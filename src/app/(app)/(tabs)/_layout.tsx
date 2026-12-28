import Fonts from '@/constants/Fonts';
import { useTheme } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const icon = (name: ComponentProps<typeof Ionicons>['name']) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Ionicons name={name} size={24} color={color} />;
  };

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.background },

        tabBarInactiveTintColor: theme.muted,
        tabBarActiveTintColor: theme.active,

        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 12, fontFamily: Fonts.Inter600 },
        tabBarStyle: {
          height: insets.bottom + 68,
          paddingTop: 8,
          backgroundColor: theme.surface,
          borderTopWidth: 1,
          borderTopColor: theme.line,
          elevation: 0,
        },

        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: 100 } },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: icon('home-outline') }}
      />
      <Tabs.Screen
        name="overview"
        options={{ title: 'Receipts', tabBarIcon: icon('receipt-outline') }}
      />
      <Tabs.Screen
        name="scanInvoice"
        options={{ title: 'Scan', tabBarIcon: icon('scan-outline') }}
      />
      <Tabs.Screen
        name="calendar"
        options={{ title: 'Calendar', tabBarIcon: icon('calendar-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: icon('person-outline') }}
      />
    </Tabs>
  );
}
