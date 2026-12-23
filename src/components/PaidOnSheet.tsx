import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import { DayPicker } from '@/components/receipts/DatePicker';
import Sheet from '@/components/receipts/Sheet';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDayShort } from '@/helpers/dates';
import type { Due } from '@/lib/bills';
import { formatMoney } from '@/lib/money';
import { useState } from 'react';

type PaidOnSheetProps = {
  due: Due;
  today: string;
  onChoose: (date: string) => void;
  onClose: () => void;
};

/** Asks on which day an expected expense was paid before its day came. */
export default function PaidOnSheet({
  due: { bill, date },
  today,
  onChoose,
  onClose,
}: PaidOnSheetProps) {
  const styles = useStyles();
  const [paidOn, setPaidOn] = useState(today);

  return (
    <Sheet onClose={onClose}>
      <BodyText style={styles.title}>When did you pay {bill.name}?</BodyText>
      <BodyText style={styles.message}>
        {formatMoney(bill.amount_minor, 'EUR')} counts as spent on that day.{' '}
        {formatDayShort(date, today)} gets a tick.
      </BodyText>
      <DayPicker date={paidOn} onChoose={setPaidOn} />
      <Button
        text={`Paid on ${formatDayShort(paidOn, today)}`}
        style={{ marginTop: 14 }}
        onPress={() => onChoose(paidOn)}
      />
    </Sheet>
  );
}

const useStyles = themed((theme) => ({
  title: { fontSize: 19, fontFamily: Fonts.Inter600 },
  message: {
    color: theme.muted,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 8,
    marginBottom: 12,
  },
}));
