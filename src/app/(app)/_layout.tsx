import { useAuth } from '@/providers/AuthProvider';
import { Redirect, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function AppLayout() {
  const { session } = useAuth();
  const pathname = usePathname();
  const isDarkScreen = /scanInvoice|receipts/.test(pathname);

  if (!session) {
    return <Redirect href="/auth/sign-in" />;
  }

  return (
    <>
      <StatusBar style={isDarkScreen ? 'light' : 'dark'} />

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}
