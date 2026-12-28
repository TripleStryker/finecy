import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import HeadlineText from '@/components/HeadlineText';
import { themed, useTheme } from '@/constants/theme';
import { dropLocalDraft } from '@/lib/receipts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import { dropCachedCategories } from '@/providers/CategoriesProvider';
import { useOptions } from '@/providers/OptionsProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type LinkRowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  text: string;
  details: string;
  href: Href;
};

function LinkRow({ icon, text, details, href }: LinkRowProps) {
  const theme = useTheme();
  const styles = useStyles();

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      onPress={() => router.push(href)}
    >
      <Ionicons name={icon} size={24} color={theme.active} />
      <View style={{ flex: 1, gap: 2 }}>
        <BodyText style={{ fontSize: 17 }}>{text}</BodyText>
        <BodyText style={{ color: theme.muted }}>{details}</BodyText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.muted} />
    </Pressable>
  );
}

export default function ProfilePage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { session } = useAuth();
  const { investing } = useOptions();

  return (
    <View
      style={{
        flex: 1,
        padding: 22,
        paddingTop: insets.top + 18,
        backgroundColor: theme.background,
      }}
    >
      <HeadlineText>Profile</HeadlineText>
      <BodyText style={{ color: theme.muted, fontSize: 16, marginTop: 4 }}>
        {session?.user.email}
      </BodyText>

      <View style={{ marginTop: 22 }}>
        <LinkRow
          icon="pricetags-outline"
          text="Categories"
          details="Make your own, and see what Finecy remembers"
          href="/categories"
        />
        <LinkRow
          icon="options-outline"
          text="Options"
          details="A weekly amount, and investing"
          href="/options"
        />
        {investing && (
          <LinkRow
            icon="trending-up"
            text="Investing"
            details="What you put in, and what you plan"
            href="/investing"
          />
        )}
        <LinkRow
          icon="help-circle-outline"
          text="How Finecy works"
          details="Three steps, from receipt to overview"
          href="/welcome"
        />
      </View>

      <Button
        text="Sign out"
        kind="outline"
        style={{ marginTop: 28 }}
        onPress={() => {
          if (session) {
            dropLocalDraft(session.user.id);
            dropCachedCategories(session.user.id);
          }

          supabase.auth.signOut().then(() => {
            router.replace('/auth/sign-in');
          });
        }}
      />
    </View>
  );
}

const useStyles = themed((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
}));
