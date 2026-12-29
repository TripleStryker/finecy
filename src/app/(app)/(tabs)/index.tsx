import HeadlineText from '@/components/HeadlineText';
import PeriodPicker from '@/components/PeriodPicker';
import formatPeriod from '@/helpers/formatPeriod';
import getInvoiceDate from '@/helpers/getInvoiceDate';
import getInvoiceMonth from '@/helpers/getInvoiceMonth';
import getInvoiceTotal from '@/helpers/getInvoiceTotal';
import useInvoices from '@/hooks/useInvoices';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// The current month in the format YYYY-MM
const getThisMonth = () => {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export default function DashboardPage() {
  const insets = useSafeAreaInsets();

  const { profile } = useAuth();

  const { invoices, loading } = useInvoices();

  // Month (YYYY-MM) or whole year (YYYY)
  const [period, setPeriod] = useState(getThisMonth);
  const [pickerVisible, setPickerVisible] = useState(false);

  // After saving, the month of the new receipt is shown
  const { saved, month } = useLocalSearchParams<{
    saved?: string;
    month?: string;
  }>();

  useEffect(() => {
    if (saved && month) {
      setPeriod(month);
    }
  }, [saved, month]);

  const periodInvoices = invoices.filter((invoice) =>
    getInvoiceMonth(invoice).startsWith(period),
  );

  useEffect(() => {
    if (!profile) {
      console.error(`[DashboardPage] No profile found`);

      supabase.auth.signOut().then(() => {
        router.replace('/auth/sign-in');
      });
    }
  }, [profile]);

  const totalSpent = periodInvoices.reduce(
    (acc, invoice) => acc + getInvoiceTotal(invoice),
    0,
  );

  return (
    <View
      style={{
        backgroundColor: 'white',
        paddingTop: insets.top,

        flex: 1,
      }}
    >
      <View style={{ padding: 20 }}>
        <HeadlineText>Dashboard</HeadlineText>

        <Pressable
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'flex-start',
            gap: 8,

            marginTop: 12,
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 8,
            backgroundColor: '#EAECF0',
          }}
          onPress={() => setPickerVisible(true)}
        >
          <Text style={{ fontSize: 16 }}>{formatPeriod(period)}</Text>
          <CaretIcon size={IconSize.SM} color="#666F76" rotate={-90} />
        </Pressable>

        <Text style={{ fontSize: 20, fontWeight: 'bold', marginTop: 12 }}>
          Total spent: {totalSpent.toFixed(2)}€
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }}>
        {!loading && periodInvoices.length === 0 && (
          <Text style={{ fontSize: 16 }}>
            {invoices.length === 0
              ? 'No receipts yet'
              : `No receipts in ${formatPeriod(period)}`}
          </Text>
        )}

        {periodInvoices.map((invoice) => (
          <Pressable
            key={invoice.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,

              paddingVertical: 14,
              borderBottomWidth: 1,
              borderBottomColor: '#EAECF0',
            }}
            onPress={() =>
              router.push({
                pathname: '/invoices/[id]',
                params: { id: invoice.id },
              })
            }
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold' }}>
                {invoice.name}
              </Text>
              <Text style={{ color: '#666F76' }}>
                {getInvoiceDate(invoice)}
              </Text>
            </View>

            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>
              {getInvoiceTotal(invoice).toFixed(2)}€
            </Text>

            <CaretIcon size={IconSize.SM} color="#666F76" rotate={180} />
          </Pressable>
        ))}
      </ScrollView>

      {pickerVisible && (
        <PeriodPicker
          period={period}
          onSelect={(value) => {
            setPeriod(value);
            setPickerVisible(false);
          }}
          onClose={() => setPickerVisible(false)}
        />
      )}
    </View>
  );
}
