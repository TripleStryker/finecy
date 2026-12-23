import Button from '@/components/Button';
import HeadlineText from '@/components/HeadlineText';
import { dropLocalDraft } from '@/lib/receipts';
import { supabase } from '@/lib/supabase';
import { dropCachedCategories } from '@/providers/CategoriesProvider';
import { useAuth } from '@/providers/AuthProvider';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfilePage() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();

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

        <Button
          text="Categories"
          color="white"
          borderColor="#5AA4FE"
          textColor="#1B2128"
          onPress={() => router.push('/categories')}
          style={{ marginTop: 40 }}
        />

        <Button
          text="Sign out"
          onPress={() => {
            if (session) {
              dropLocalDraft(session.user.id);
              dropCachedCategories(session.user.id);
            }

            supabase.auth.signOut().then(() => {
              router.replace('/auth/sign-in');
            });
          }}
          style={{ marginTop: 16 }}
        />
      </View>
    </View>
  );
}
