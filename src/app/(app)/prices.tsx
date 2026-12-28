import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import HeadlineText from '@/components/HeadlineText';
import MonthSwitcher from '@/components/MonthSwitcher';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDayShort, formatMonth, toCalendarDate } from '@/helpers/dates';
import { formatPrice } from '@/helpers/priceText';
import { formatMoney } from '@/lib/money';
import { monthOf } from '@/lib/monthSummary';
import {
  priceChangesIn,
  type PriceChange,
  type PriceHistory,
} from '@/lib/prices';
import { loadPrices } from '@/lib/priceStore';
import { useAuth } from '@/providers/AuthProvider';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function ChangeRow({ before, now }: PriceChange) {
  const theme = useTheme();
  const styles = useStyles();
  const difference = now.price - before.price;
  const isMore = difference > 0;
  const percent = Math.round((Math.abs(difference) / before.price) * 100);

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      onPress={() => router.push(`/receipts/${now.receiptId}`)}
    >
      <Ionicons
        name={isMore ? 'arrow-up' : 'arrow-down'}
        size={20}
        color={isMore ? theme.problem : theme.active}
      />
      <View style={{ flex: 1 }}>
        <BodyText style={{ fontSize: 17 }}>{now.title}</BodyText>
        <BodyText style={styles.details}>
          {now.merchant}, {formatDayShort(now.date)}
        </BodyText>
        <BodyText style={styles.details}>
          {formatMoney(before.price, before.currency)} on{' '}
          {formatDayShort(before.date)}, now {formatPrice(now)}
        </BodyText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <BodyText style={styles.amount}>
          {isMore ? '+' : '-'}
          {formatMoney(Math.abs(difference), now.currency)}
        </BodyText>
        {percent > 0 && (
          <BodyText style={styles.details}>
            {percent}% {isMore ? 'more' : 'less'}
          </BodyText>
        )}
      </View>
    </Pressable>
  );
}

/** Products whose normal price changed at the same shop. */
export default function PricesPage() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const { month: startMonth } = useLocalSearchParams<{ month?: string }>();

  const [month, setMonth] = useState(
    startMonth ?? monthOf(toCalendarDate(new Date())),
  );
  const [history, setHistory] = useState<PriceHistory | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;

      loadPrices(userId)
        .then((prices) => {
          if (!current) return;

          setFailed(false);
          setHistory(prices);
        })
        .catch(() => current && setFailed(true));

      return () => {
        current = false;
      };
    }, [userId]),
  );

  const changes = history && priceChangesIn(history, month);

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
      <HeadlineText>Price changes</HeadlineText>
      <MonthSwitcher month={month} onChange={setMonth} />

      {failed && (
        <BodyText style={styles.hint}>
          Prices could not be loaded. Check your connection and open this page
          again.
        </BodyText>
      )}

      {!failed && changes?.length === 0 && (
        <BodyText style={styles.hint}>
          No price changes seen in {formatMonth(month)}. They appear when you
          scan the same product from the same shop again.
        </BodyText>
      )}

      {changes?.map((change) => (
        <ChangeRow
          key={`${change.now.product}${change.now.date}`}
          {...change}
        />
      ))}

      <BodyText style={[styles.hint, { marginTop: 22 }]}>
        Each shop is compared only with itself, and discounts printed on the
        receipt are left out. Weighed products are compared by the kilo.
      </BodyText>
    </ScrollView>
  );
}

const useStyles = themed((theme) => ({
  hint: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  details: { color: theme.muted, fontSize: 14, marginTop: 2 },
  amount: { fontSize: 17, fontFamily: Fonts.Inter600 },
}));
