import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import HeadlineText from '@/components/HeadlineText';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfilePage() {
  const insets = useSafeAreaInsets();

  const { session } = useAuth();

  const isGuest = session?.user.is_anonymous;

  const signOut = () => {
    supabase.auth.signOut().then(() => {
      router.replace('/auth/sign-in');
    });
  };

  const createAccount = () => router.push('/create-account');

  const confirmSignOut = () =>
    Alert.alert(
      'Sign out and lose your receipts?',
      'A guest cannot log in again. Create an account to keep your receipts.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: signOut },
        { text: 'Create account', onPress: createAccount },
      ],
    );

  return (
    <View
      style={{
        backgroundColor: 'white',
        paddingTop: insets.top,

        flex: 1,
      }}
    >
      <View style={{ padding: 20 }}>
        <HeadlineText>Profile</HeadlineText>

        <BodyText style={{ fontSize: 18, marginTop: 12 }}>
          {isGuest ? 'Guest' : session?.user.email}
        </BodyText>

        {isGuest && (
          <>
            <BodyText style={{ color: '#666F76', marginTop: 4 }}>
              Create an account to open your receipts after signing out or on
              another phone.
            </BodyText>

            <Button
              text="Create account"
              onPress={createAccount}
              style={{ marginTop: 40 }}
            />
          </>
        )}

        <Button
          text="Sign out"
          onPress={isGuest ? confirmSignOut : signOut}
          color="white"
          borderColor="#5AA4FE"
          textColor="#1B2128"
          style={{ marginTop: isGuest ? 10 : 40 }}
        />
      </View>
    </View>
  );
}
