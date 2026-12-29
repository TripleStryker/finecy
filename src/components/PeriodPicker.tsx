import CaretIcon from '@/svg/icons/CaretIcon';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type PeriodPickerProps = {
  period: string;
  onSelect: (period: string) => void;
  onClose: () => void;
};

const MONTHS = Array.from({ length: 12 }, (_, index) => ({
  number: String(index + 1).padStart(2, '0'),
  name: new Date(2026, index, 1).toLocaleDateString('en-GB', {
    month: 'short',
  }),
}));

// Lets the user choose a month (YYYY-MM) or a whole year (YYYY)
export default function PeriodPicker({
  period,
  onSelect,
  onClose,
}: PeriodPickerProps) {
  const [year, setYear] = useState(Number(period.slice(0, 4)));

  const options = [
    { value: String(year), name: 'Whole year' },
    ...MONTHS.map(({ number, name }) => ({ value: `${year}-${number}`, name })),
  ];

  return (
    <Modal
      animationType="fade"
      transparent
      visible
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.background} onPress={onClose}>
        <Pressable style={styles.container}>
          <View style={styles.header}>
            <Pressable style={{ padding: 8 }} onPress={() => setYear(year - 1)}>
              <CaretIcon color="#1B2128" />
            </Pressable>

            <Text style={styles.title}>{year}</Text>

            <Pressable style={{ padding: 8 }} onPress={() => setYear(year + 1)}>
              <CaretIcon color="#1B2128" rotate={180} />
            </Pressable>
          </View>

          <View style={styles.options}>
            {options.map(({ value, name }) => (
              <Pressable
                key={value}
                style={[
                  styles.option,
                  value.length === 4 && { width: '100%' },
                  value === period && { backgroundColor: '#5AA4FE' },
                ]}
                onPress={() => onSelect(value)}
              >
                <Text style={styles.text}>{name}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#1B2128AA',
  },
  container: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  option: {
    width: '32%',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#EAECF0',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  text: {
    fontSize: 16,
  },
});
