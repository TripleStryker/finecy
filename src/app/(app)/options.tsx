import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import HeadlineText from '@/components/HeadlineText';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { useWork } from '@/helpers/useWork';
import { useOptions, type Options } from '@/providers/OptionsProvider';
import { ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const OPTIONS: { id: keyof Options; name: string; text: string }[] = [
  {
    id: 'weekly_amount',
    name: 'Safe to spend this week',
    text: 'Home shows an amount for this week, from your monthly budget. Expected expenses are set aside first. Money left over is shared over the coming weeks.',
  },
  {
    id: 'investing',
    name: 'Investing',
    text: 'Record money you put into investments. It does not count as spending, but it is not left over either. Finecy does not follow what your investments are worth.',
  },
];

/** Turns parts of the app on or off. */
export default function OptionsPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const options = useOptions();
  const { busy, run } = useWork(() => {});

  return (
    <ScrollView
      style={{ marginTop: insets.top }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: 12,
        paddingBottom: insets.bottom + 32,
      }}
    >
      <BackButton fallback="/profile" />
      <HeadlineText style={{ marginBottom: 8 }}>Options</HeadlineText>

      {OPTIONS.map(({ id, name, text }) => (
        <View key={id} style={styles.option}>
          <View style={styles.row}>
            <BodyText style={styles.name}>{name}</BodyText>
            <Switch
              value={options[id]}
              disabled={!!busy}
              accessibilityLabel={name}
              trackColor={{ false: theme.track, true: theme.accent }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={theme.track}
              onValueChange={(on) =>
                run('Saving', async () => {
                  await options.setOption(id, on);

                  return `${name} is ${on ? 'on' : 'off'}`;
                })
              }
            />
          </View>
          <BodyText style={styles.text}>{text}</BodyText>
        </View>
      ))}

      <BodyText style={[styles.text, { marginTop: 18 }]}>
        Turning an option off hides it. Nothing you saved is deleted.
      </BodyText>
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  option: {
    gap: 6,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  name: { flexShrink: 1, fontSize: 18, fontFamily: Fonts.Inter600 },
  text: { color: theme.muted, fontSize: 15, lineHeight: 22 },
}));
