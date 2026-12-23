import { useTheme } from '@/constants/theme';
import { useAuth } from '@/providers/AuthProvider';
import CategoriesProvider from '@/providers/CategoriesProvider';
import DialogProvider from '@/providers/DialogProvider';
import OptionsProvider from '@/providers/OptionsProvider';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function AppLayout() {
  const { session } = useAuth();
  const { background } = useTheme();

  if (!session) {
    return <Redirect href="/auth/sign-in" />;
  }

  return (
    // A different person signing in starts with their own list.
    <CategoriesProvider key={session.user.id}>
      <StatusBar style="auto" />

      <OptionsProvider>
        <DialogProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: background },
            }}
          >
            <Stack.Screen name="(tabs)" />
          </Stack>
        </DialogProvider>
      </OptionsProvider>
    </CategoriesProvider>
  );
}
