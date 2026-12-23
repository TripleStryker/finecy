import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { Pressable, View } from 'react-native';

type SegmentsProps<T extends string> = {
  options: { id: T; name: string }[];
  chosen: T;
  onChoose: (id: T) => void;
};

/** A switch between a few choices that are all visible. */
export default function Segments<T extends string>({
  options,
  chosen,
  onChoose,
}: SegmentsProps<T>) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      {options.map(({ id, name }) => (
        <Pressable
          key={id}
          style={[styles.option, id === chosen && styles.chosen]}
          accessibilityRole="button"
          accessibilityState={{ selected: id === chosen }}
          onPress={() => onChoose(id)}
        >
          <BodyText style={[styles.text, id === chosen && styles.chosenText]}>
            {name}
          </BodyText>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = themed((theme) => ({
  row: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    backgroundColor: theme.raised,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  chosen: { backgroundColor: theme.text },
  text: { fontSize: 16, fontFamily: Fonts.Inter600 },
  chosenText: { color: theme.background },
}));
