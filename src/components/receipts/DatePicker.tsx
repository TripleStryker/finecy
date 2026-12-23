import Sheet from '@/components/receipts/Sheet';
import { useScheme, useTheme } from '@/constants/theme';
import { toCalendarDate } from '@/helpers/dates';
import DateTimePicker, { useDefaultStyles } from 'react-native-ui-datepicker';

type DatePickerProps = {
  date: string | null;
  allowFuture?: boolean;
  onChoose: (date: string | null) => void;
};

/** A month to choose a day in. */
export function DayPicker({
  date,
  allowFuture = false,
  onChoose,
}: Omit<DatePickerProps, 'onChoose'> & { onChoose: (date: string) => void }) {
  const theme = useTheme();
  const defaultStyles = useDefaultStyles(useScheme());

  return (
    <DateTimePicker
      mode="single"
      calendar="gregory"
      firstDayOfWeek={1}
      date={date ? new Date(`${date}T12:00:00`) : undefined}
      maxDate={allowFuture ? undefined : new Date()}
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
  );
}

/** Asks for a day and closes as soon as one is chosen. */
export default function DatePicker(props: DatePickerProps) {
  return (
    <Sheet onClose={() => props.onChoose(null)}>
      <DayPicker {...props} />
    </Sheet>
  );
}
