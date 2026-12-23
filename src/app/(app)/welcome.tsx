import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import HeadlineText from '@/components/HeadlineText';
import Wordmark from '@/components/Wordmark';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { markWelcomeSeen } from '@/helpers/welcome';
import { useAuth } from '@/providers/AuthProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const STEPS = [
  {
    icon: 'camera-outline',
    title: 'Photograph a receipt',
    text: 'Finecy reads the store, the total and every item for you.',
  },
  {
    icon: 'checkmark-circle-outline',
    title: 'Check it and save',
    text: 'Move an item to another category if you like. Finecy remembers it for next time.',
  },
  {
    icon: 'pie-chart-outline',
    title: 'See where your money goes',
    text: 'Open a category to see each shop and product, and where you could spend less.',
  },
] as const;

/** Shown once to each person, and again from Profile. */
export default function WelcomePage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { session } = useAuth();

  const leave = (to: Href) => {
    if (session) markWelcomeSeen(session.user.id);

    router.dismissTo(to);
  };

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={{
        flexGrow: 1,
        padding: 22,
        paddingTop: insets.top + 18,
        paddingBottom: insets.bottom + 22,
      }}
    >
      <Wordmark />

      <HeadlineText style={styles.title}>
        Know where your money goes
      </HeadlineText>

      <View style={styles.card}>
        {STEPS.map(({ icon, title, text }) => (
          <View key={title} style={styles.step}>
            <Ionicons name={icon} size={28} color={theme.accent} />
            <View style={{ flex: 1, gap: 4 }}>
              <BodyText style={styles.stepTitle}>{title}</BodyText>
              <BodyText style={styles.stepText}>{text}</BodyText>
            </View>
          </View>
        ))}
      </View>

      <View style={{ flex: 1, minHeight: 24 }} />

      <Button
        text="Scan a receipt"
        icon="scan"
        onPress={() => leave('/scanInvoice')}
      />
      <Button
        text="Look around first"
        kind="outline"
        style={{ marginTop: 12 }}
        onPress={() => leave('/')}
      />
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  title: { fontSize: 38, lineHeight: 44, marginTop: 36, marginBottom: 26 },
  card: {
    gap: 26,
    padding: 24,
    borderRadius: 24,
    backgroundColor: theme.hero,
  },
  step: { flexDirection: 'row', gap: 18 },
  stepTitle: { fontSize: 18, fontFamily: Fonts.Inter600, color: theme.onHero },
  stepText: { fontSize: 15, lineHeight: 22, color: theme.onHeroMuted },
}));
