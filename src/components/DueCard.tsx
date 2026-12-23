import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import PaidOnSheet from '@/components/PaidOnSheet';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDay, formatDayShort } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { describeEvery, isInvestment, type Due } from '@/lib/bills';
import { acceptBill, acceptInvestment, skipBill } from '@/lib/billStore';
import { formatAmount, formatMoney } from '@/lib/money';
import { savePayload, simpleDraft } from '@/lib/receiptDraft';
import { isProbablySaved, newId } from '@/lib/receipts';
import { useCategories } from '@/providers/CategoriesProvider';
import { useDialog } from '@/providers/DialogProvider';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

type DueCardProps = {
  due: Due;
  today: string;
  isSkipped?: boolean;
  /** Off where the day is already the heading. */
  hasDate?: boolean;
  onChanged: () => void;
};

/** One expected expense on one day: add it, change it, or skip it this time. */
export default function DueCard({
  due: { bill, date },
  today,
  isSkipped = false,
  hasDate = true,
  onChanged,
}: DueCardProps) {
  const styles = useStyles();
  const ask = useDialog();
  const { categories } = useCategories();
  const [id] = useState(newId); // the same for every tap, so it is never added twice
  const { busy, run } = useWork(onChanged);
  const [askingDate, setAskingDate] = useState(false);
  const isPlan = isInvestment(bill);
  const isEarly = date > today;

  const skip = (skipped: boolean) =>
    run('Saving', async () => {
      await skipBill(bill.id, date, skipped);

      return skipped
        ? `${bill.name} skipped this time`
        : 'It is expected again';
    });

  const accept = (paidOn: string, evenIfSaved = false) =>
    run('Saving', async () => {
      const day = formatDayShort(paidOn, today);

      if (!bill.category_id) {
        await acceptInvestment(bill.id, date, {
          id,
          name: bill.name,
          date: paidOn,
          amount: bill.amount_minor,
        });

        return paidOn === date
          ? `${bill.name} added to your investments`
          : `Invested in ${bill.name} on ${day}`;
      }

      const payload = savePayload(
        simpleDraft(id, {
          name: bill.name,
          date: paidOn,
          amount: bill.amount_minor,
          categoryId: bill.category_id,
        }),
      );

      if (!payload) return null;

      if (!evenIfSaved && (await isProbablySaved(payload))) {
        ask({
          title: 'You may have this already',
          message: `Saved spending has the same name, date and amount as ${bill.name}. Adding it too would count the money twice.`,
          actions: [
            { text: 'Don’t add it again', onPress: () => skip(true) },
            {
              text: 'It’s different, add it',
              onPress: () => accept(paidOn, true),
            },
          ],
        });

        return null;
      }

      await acceptBill(bill.id, date, payload);

      return paidOn === date
        ? `${bill.name} added to ${categories.name(bill.category_id)}`
        : `${bill.name} paid on ${day}`;
    });

  return (
    <View style={[styles.card, !!busy && { opacity: 0.6 }]}>
      <View style={styles.row}>
        <CategoryBadge id={bill.category_id} />
        <View style={{ flex: 1 }}>
          <BodyText style={styles.name}>{bill.name}</BodyText>
          <BodyText style={styles.details}>
            {isSkipped
              ? 'Skipped this time'
              : `${describeEvery(bill.every)}${hasDate ? `. ${formatDay(date, today)}` : ''}`}
          </BodyText>
        </View>
        <BodyText style={styles.name}>
          {formatMoney(bill.amount_minor, 'EUR')}
        </BodyText>
      </View>

      {isSkipped ? (
        <Pressable
          style={[styles.link, styles.undo]}
          accessibilityRole="button"
          onPress={() => skip(false)}
        >
          <BodyText style={styles.linkText}>Expect it after all</BodyText>
        </Pressable>
      ) : (
        <View style={styles.actions}>
          <Button
            text={
              isEarly
                ? isPlan
                  ? 'Already invested'
                  : 'Already paid'
                : `${isPlan ? 'Invest' : 'Add'} €${formatAmount(bill.amount_minor)}`
            }
            kind={isEarly ? 'outline' : 'gold'}
            style={styles.add}
            disabled={!!busy}
            onPress={() => (isEarly ? setAskingDate(true) : accept(date))}
          />
          <Pressable
            style={styles.link}
            accessibilityRole="button"
            accessibilityLabel={`Change ${bill.name} this time`}
            onPress={() =>
              router.push({
                pathname: '/entry',
                params: { bill: bill.id, due: date },
              })
            }
          >
            <BodyText style={styles.linkText}>Change</BodyText>
          </Pressable>
          <Pressable
            style={styles.link}
            accessibilityRole="button"
            accessibilityLabel={`Skip ${bill.name} this time`}
            onPress={() => skip(true)}
          >
            <BodyText style={styles.linkText}>Skip</BodyText>
          </Pressable>
        </View>
      )}

      {askingDate && (
        <PaidOnSheet
          due={{ bill, date }}
          today={today}
          onClose={() => setAskingDate(false)}
          onChoose={(paidOn) => {
            setAskingDate(false);
            accept(paidOn);
          }}
        />
      )}
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: {
    gap: 12,
    marginTop: 10,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 17, fontFamily: Fonts.Inter600 },
  details: { color: theme.muted, fontSize: 14, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  add: { flex: 1, width: 'auto', height: 48, marginRight: 4 },
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  undo: { alignSelf: 'flex-start', marginLeft: -8, marginVertical: -8 },
  linkText: { color: theme.active, fontSize: 15, fontFamily: Fonts.Inter600 },
}));
