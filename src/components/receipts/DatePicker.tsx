import Sheet from '@/components/receipts/Sheet';
import { toCalendarDate } from '@/helpers/dates';
import DateTimePicker, { useDefaultStyles } from 'react-native-ui-datepicker';

type DatePickerProps = {
  date: string | null;
  onChoose: (date: string | null) => void;
};

export default function DatePicker({ date, onChoose }: DatePickerProps) {
  const defaultStyles = useDefaultStyles('dark');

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
          today: { backgroundColor: '#343B42' },
          selected: { backgroundColor: '#0D6EFD' },
          selected_label: { color: 'white' },
        }}
        onChange={({ date: chosen }) =>
          chosen && onChoose(toCalendarDate(new Date(chosen as Date)))
        }
      />
    </Sheet>
  );
}
