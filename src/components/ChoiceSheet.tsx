import BodyText from '@/components/BodyText';
import Sheet from '@/components/receipts/Sheet';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, useWindowDimensions } from 'react-native';

type ChoiceSheetProps<T extends string> = {
  title: string;
  options: { id: T; name: string; details?: string }[];
  chosen: T;
  onChoose: (id: T) => void;
  onClose: () => void;
};

/** A list to pick one thing from. The current choice has a tick. */
export default function ChoiceSheet<T extends string>({
  title,
  options,
  chosen,
  onChoose,
  onClose,
}: ChoiceSheetProps<T>) {
  const theme = useTheme();
  const styles = useStyles();
  const { height } = useWindowDimensions();

  return (
    <Sheet onClose={onClose}>
      <BodyText style={styles.title}>{title}</BodyText>

      <ScrollView style={{ maxHeight: height * 0.65 }}>
        {options.map(({ id, name, details }) => (
          <Pressable
            key={id}
            style={styles.row}
            accessibilityRole="button"
            accessibilityState={{ selected: id === chosen }}
            onPress={() => {
              onChoose(id);
              onClose();
            }}
          >
            <BodyText style={styles.name}>{name}</BodyText>
            {details && <BodyText style={styles.details}>{details}</BodyText>}
            <Ionicons
              name="checkmark"
              size={22}
              color={id === chosen ? theme.active : 'transparent'}
            />
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  );
}

const useStyles = themed((theme) => ({
  title: { fontSize: 19, fontFamily: Fonts.Inter600, marginBottom: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  name: { flex: 1, fontSize: 17 },
  details: { color: theme.muted, fontSize: 15 },
}));
