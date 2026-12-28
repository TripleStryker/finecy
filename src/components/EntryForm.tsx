import BackButton from '@/components/BackButton';
import BodyText from '@/components/BodyText';
import CategoryBadge from '@/components/CategoryBadge';
import HeadlineText from '@/components/HeadlineText';
import Loader from '@/components/Loader';
import CategoryPicker from '@/components/receipts/CategoryPicker';
import DatePicker from '@/components/receipts/DatePicker';
import Fonts from '@/constants/Fonts';
import { themed, useTheme } from '@/constants/theme';
import { formatDate, toCalendarDate } from '@/helpers/dates';
import { parseAmount } from '@/lib/money';
import { useCategories } from '@/providers/CategoriesProvider';
import type { Href } from 'expo-router';
import { useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type EntryValues = {
  name: string;
  amountText: string;
  date: string;
  categoryId: string;
};

export const emptyEntry = (date?: string): EntryValues => ({
  name: '',
  amountText: '',
  date: date ?? toCalendarDate(new Date()),
  categoryId: '',
});

type EntryFormProps = {
  title: string;
  fallback: Href;
  /** Shown above the fields. */
  top?: ReactNode;
  values: EntryValues;
  onChange: (values: EntryValues) => void;
  nameLabel?: string;
  namePlaceholder?: string;
  dateLabel?: string;
  hasCategory?: boolean;
  allowFuture?: boolean;
  busy: string;
};

/** A page with an amount, a name, a category and a date. Its buttons are the children. */
export default function EntryForm({
  title,
  fallback,
  top,
  values,
  onChange,
  nameLabel = 'Place or what it was for',
  namePlaceholder = 'For example Rent',
  dateLabel = 'Date',
  hasCategory = true,
  allowFuture = false,
  busy,
  children,
}: PropsWithChildren<EntryFormProps>) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { categories } = useCategories();
  const [sheet, setSheet] = useState<'date' | 'category' | null>(null);

  const { name, amountText, date, categoryId } = values;
  const amount = parseAmount(amountText);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={{ marginTop: insets.top }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 22,
          paddingTop: 12,
          paddingBottom: insets.bottom + 32,
          gap: 12,
        }}
      >
        <View>
          <BackButton fallback={fallback} />
          <HeadlineText>{title}</HeadlineText>
        </View>

        {top}

        <BodyText style={styles.label}>Amount in euros</BodyText>
        <TextInput
          style={styles.input}
          value={amountText}
          keyboardType="numeric"
          maxLength={12}
          accessibilityLabel="Amount in euros"
          onChangeText={(text) => onChange({ ...values, amountText: text })}
        />
        {!!amountText && (!amount || amount < 0) && (
          <BodyText style={styles.problem}>
            Enter an amount such as 12 or 12.50.
          </BodyText>
        )}

        <BodyText style={styles.label}>{nameLabel}</BodyText>
        <TextInput
          style={styles.input}
          value={name}
          maxLength={200}
          accessibilityLabel="Name"
          placeholder={namePlaceholder}
          placeholderTextColor={theme.muted}
          onChangeText={(text) => onChange({ ...values, name: text })}
        />

        {hasCategory && (
          <>
            <BodyText style={styles.label}>Category</BodyText>
            <Pressable
              style={[styles.input, styles.choice]}
              accessibilityRole="button"
              accessibilityLabel="Category"
              onPress={() => setSheet('category')}
            >
              {!!categoryId && <CategoryBadge id={categoryId} />}
              <BodyText style={{ fontSize: 16 }}>
                {categoryId ? categories.name(categoryId) : 'Choose'}
              </BodyText>
            </Pressable>
          </>
        )}

        <BodyText style={styles.label}>{dateLabel}</BodyText>
        <Pressable
          style={[styles.input, styles.choice]}
          accessibilityRole="button"
          accessibilityLabel={dateLabel}
          onPress={() => setSheet('date')}
        >
          <BodyText style={{ fontSize: 16 }}>{formatDate(date)}</BodyText>
        </Pressable>

        {children}
      </ScrollView>

      {sheet === 'date' && (
        <DatePicker
          date={date}
          allowFuture={allowFuture}
          onChoose={(chosen) => {
            setSheet(null);
            if (chosen) onChange({ ...values, date: chosen });
          }}
        />
      )}

      {sheet === 'category' && (
        <CategoryPicker
          onChoose={(chosen) => {
            setSheet(null);
            if (chosen) onChange({ ...values, categoryId: chosen });
          }}
        />
      )}

      {!!busy && <Loader text={busy} />}
    </KeyboardAvoidingView>
  );
}

const useStyles = themed((theme) => ({
  label: { color: theme.muted, fontSize: 15 },
  problem: { color: theme.problem, fontSize: 15 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.field,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: theme.text,
    backgroundColor: theme.surface,
    fontFamily: Fonts.Inter400,
    fontSize: 16,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
}));
