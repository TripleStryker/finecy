import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import SpendingLine from '@/components/SpendingLine';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDate, toCalendarDate } from '@/helpers/dates';
import { describeEvery, isInvestment, nextDue, type Bill } from '@/lib/bills';
import { loadBills } from '@/lib/billStore';
import { listInvestments, type Investment } from '@/lib/ledger';
import { formatMoney } from '@/lib/money';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const sum = (investments: Investment[]) =>
  investments.reduce((total, { amount }) => total + amount, 0);

/** Everything put into investments or taken out, and what is planned. */
export default function InvestingPage() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const today = toCalendarDate(new Date());

  const [investments, setInvestments] = useState<Investment[] | null>(null);
  const [plans, setPlans] = useState<Bill[]>([]);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      Promise.all([listInvestments(), loadBills()])
        .then(([entries, bills]) => {
          if (!current) return;

          setFailed(false);
          setInvestments(entries);
          setPlans(bills.filter(isInvestment));
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
    }, []),
  );

  const thisYear = (investments ?? []).filter(
    ({ date }) => date.slice(0, 4) === today.slice(0, 4),
  );

  const planDetails = (plan: Bill) => {
    const next = nextDue(plan, today);

    return `${describeEvery(plan.every)}${next ? `, next on ${formatDate(next)}` : ''}`;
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
      <BackButton fallback="/" />
      <HeadlineText>Investing</HeadlineText>

      {failed && (
        <BodyText style={styles.hint}>
          Your investments could not be loaded. Check your connection and open
          this page again.
        </BodyText>
      )}

      {investments && (
        <>
          <View style={styles.total}>
            <BodyText style={styles.hint}>Put in so far</BodyText>
            <BodyText style={styles.amount}>
              {formatMoney(sum(investments), 'EUR')}
            </BodyText>
            <BodyText style={styles.hint}>
              {formatMoney(sum(thisYear), 'EUR')} of it in {today.slice(0, 4)}.
              This is what you put in, less what you took out, not what it is
              worth now.
            </BodyText>
          </View>

          <Button
            text="Add an investment"
            icon="add"
            onPress={() =>
              router.push({
                pathname: '/entry',
                params: { kind: 'investment' },
              })
            }
          />
          <Button
            text="Plan one that repeats"
            icon="repeat"
            kind="outline"
            style={{ marginTop: 10 }}
            onPress={() =>
              router.push({ pathname: '/bill', params: { kind: 'investment' } })
            }
          />
        </>
      )}

      {plans.length > 0 && <BodyText style={styles.section}>Planned</BodyText>}
      {plans.map((plan) => (
        <SpendingLine
          key={plan.id}
          icon={<CategoryBadge id={null} />}
          label={plan.name}
          details={planDetails(plan)}
          spent={plan.amount_minor}
          onPress={() =>
            router.push({ pathname: '/bill', params: { id: plan.id } })
          }
        />
      ))}

      {!!investments?.length && (
        <BodyText style={styles.section}>What you recorded</BodyText>
      )}
      {investments?.map(({ id, name, date, amount }) => (
        <SpendingLine
          key={id}
          label={name}
          details={`${formatDate(date)}${amount < 0 ? ', taken out' : ''}`}
          spent={amount}
          onPress={() => router.push({ pathname: '/entry', params: { id } })}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  hint: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  total: {
    marginTop: 14,
    marginBottom: 14,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  amount: { fontSize: 36, fontFamily: Fonts.Inter600, marginVertical: 4 },
  section: {
    fontSize: 19,
    fontFamily: Fonts.Inter600,
    marginTop: 28,
    marginBottom: 4,
  },
}));
