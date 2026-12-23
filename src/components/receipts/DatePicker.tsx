import Sheet from '@/components/receipts/Sheet';
import { useScheme, useTheme } from '@/constants/theme';
import { toCalendarDate } from '@/helpers/dates';
import DateTimePicker, { useDefaultStyles } from 'react-native-ui-datepicker';

type DatePickerProps = {
  date: string | null;
  onChoose: (date: string | null) => void;
};

export default function DatePicker({ date, onChoose }: DatePickerProps) {
  const theme = useTheme();
  const defaultStyles = useDefaultStyles(useScheme());

  return (
    <Sheet onClose={() => onChoose(null)}>
      <DateTimePicker
        mode="single"
        calendar="gregory"
        firstDayOfWeek={1}
        date={date ? new Date(`${date}T12:00:00`) : undefined}
        maxDate={new Date()}
        styles={{
          ...defaultStyles,
          today: { backgroundColor: theme.raised },
          selected: { backgroundColor: theme.accent },
          selected_label: { color: theme.onAccent },
        }}
        onChange={({ date: chosen }) =>
          chosen && onChoose(toCalendarDate(new Date(chosen as Date)))
        }
      />
    </Sheet>
  );
}
