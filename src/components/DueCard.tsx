import BodyText from '@/components/BodyText';
import Button from '@/components/Button';
import CategoryBadge from '@/components/CategoryBadge';
import Fonts from '@/constants/Fonts';
import { themed } from '@/constants/theme';
import { formatDay } from '@/helpers/dates';
import { useWork } from '@/helpers/useWork';
import { describeEvery, type Due } from '@/lib/bills';
import { acceptBill, skipBill } from '@/lib/billStore';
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
  onChanged: () => void;
};

/** One expected expense on one day: add it, change it, or skip it this time. */
export default function DueCard({
  due: { bill, date },
  today,
  isSkipped = false,
  onChanged,
}: DueCardProps) {
  const styles = useStyles();
  const ask = useDialog();
  const { categories } = useCategories();
  const [id] = useState(newId); // the same for every tap, so it is never added twice
  const { busy, run } = useWork(onChanged);
  const isEarly = date > today;

  const skip = (skipped: boolean) =>
    run('Saving', async () => {
      await skipBill(bill.id, date, skipped);

      return skipped
        ? `${bill.name} skipped this time`
        : 'It is expected again';
    });

  const accept = (evenIfSaved = false) =>
    run('Saving', async () => {
      const payload = savePayload(
        simpleDraft(id, {
          name: bill.name,
          date: isEarly ? today : date,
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
            { text: 'It’s different, add it', onPress: () => accept(true) },
          ],
        });

        return null;
      }

      await acceptBill(bill.id, date, payload);

      return `${bill.name} added to ${categories.name(bill.category_id)}`;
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
              : `${describeEvery(bill.every)}. ${formatDay(date, today)}`}
          </BodyText>
        </View>
        <BodyText style={styles.name}>
          {formatMoney(bill.amount_minor, 'EUR')}
        </BodyText>
      </View>

      {!isSkipped && (
        <Button
          text={
            isEarly
              ? 'Already paid, add it today'
              : `Add €${formatAmount(bill.amount_minor)}`
          }
          kind={isEarly ? 'outline' : 'gold'}
          disabled={!!busy}
          onPress={() => accept()}
        />
      )}

      <View style={styles.links}>
        {isSkipped ? (
          <Pressable
            style={styles.link}
            accessibilityRole="button"
            onPress={() => skip(false)}
          >
            <BodyText style={styles.linkText}>Expect it after all</BodyText>
          </Pressable>
        ) : (
          <>
            <Pressable
              style={styles.link}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/entry',
                  params: { bill: bill.id, due: date },
                })
              }
            >
              <BodyText style={styles.linkText}>Change this one</BodyText>
            </Pressable>
            <Pressable
              style={styles.link}
              accessibilityRole="button"
              onPress={() => skip(true)}
            >
              <BodyText style={styles.linkText}>Skip this one</BodyText>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const useStyles = themed((theme) => ({
  card: {
    gap: 14,
    marginTop: 10,
    padding: 16,
    paddingBottom: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 17, fontFamily: Fonts.Inter600 },
  details: { color: theme.muted, fontSize: 14, marginTop: 2 },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  link: { paddingVertical: 11 },
  linkText: { color: theme.active, fontSize: 15, fontFamily: Fonts.Inter600 },
}));
