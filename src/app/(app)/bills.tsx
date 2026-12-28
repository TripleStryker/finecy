import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import SpendingLine from '@/components/SpendingLine';
import { useTheme } from '@/constants/theme';
import { formatDate, toCalendarDate } from '@/helpers/dates';
import { describeEvery, nextDue, shownBills, type Bill } from '@/lib/bills';
import { loadBills } from '@/lib/billStore';
import { useOptions } from '@/providers/OptionsProvider';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Every expected expense, to change or to stop. */
export default function BillsPage() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { investing } = useOptions();
  const hint = { color: theme.muted, fontSize: 16, lineHeight: 24 };
  const today = toCalendarDate(new Date());

  const [bills, setBills] = useState<Bill[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      loadBills()
        .then((data) => {
          if (!current) return;

          setFailed(false);
          setBills(data);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
    }, []),
  );

  const details = (bill: Bill) => {
    const next = nextDue(bill, today);

    return `${describeEvery(bill.every)}${next ? `, next on ${formatDate(next)}` : ''}`;
  };

  return (
    <ScrollView
      style={{ marginTop: insets.top }}
      contentContainerStyle={{
        padding: 22,
        paddingTop: 12,
        paddingBottom: insets.bottom + 32,
      }}
    >
      <BackButton fallback="/calendar" />
      <HeadlineText style={{ marginBottom: 8 }}>Expected expenses</HeadlineText>

      {failed && (
        <BodyText style={hint}>
          They could not be loaded. Check your connection and open this page
          again.
        </BodyText>
      )}
      {!failed && bills && shownBills(bills, investing).length === 0 && (
        <BodyText style={hint}>
          Add what comes back, such as rent every month or sport every Monday.
          On the day, one tap adds it to your spending.
        </BodyText>
      )}

      {shownBills(bills ?? [], investing).map((bill) => (
        <SpendingLine
          key={bill.id}
          icon={<CategoryBadge id={bill.category_id} />}
          label={bill.name}
          details={details(bill)}
          spent={bill.amount_minor}
          onPress={() =>
            router.push({ pathname: '/bill', params: { id: bill.id } })
          }
        />
      ))}

      <Button
        text="Add an expected expense"
        icon="add"
        style={{ marginTop: 20 }}
        onPress={() => router.push('/bill')}
      />
    </ScrollView>
  );
}
