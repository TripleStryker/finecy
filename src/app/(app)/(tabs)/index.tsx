import HeadlineText from '@/components/HeadlineText';
import getInvoiceDate from '@/helpers/getInvoiceDate';
import getInvoiceTotal from '@/helpers/getInvoiceTotal';
import useInvoices from '@/hooks/useInvoices';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import IconSize from '@/svg/enums/IconSize';
import CaretIcon from '@/svg/icons/CaretIcon';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function DashboardPage() {
  const insets = useSafeAreaInsets();

  const { profile } = useAuth();

  const { invoices, loading } = useInvoices();

  useEffect(() => {
    if (!profile) {
      console.error(`[DashboardPage] No profile found`);

      supabase.auth.signOut().then(() => {
        router.replace('/auth/sign-in');
      });
    }
  }, [profile]);

  const totalSpent = invoices.reduce(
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
        <Text style={{ fontSize: 20, fontWeight: 'bold', marginTop: 12 }}>
          Total spent: {totalSpent.toFixed(2)}€
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }}>
        {!loading && invoices.length === 0 && (
          <Text style={{ fontSize: 16 }}>No receipts yet</Text>
        )}

        {invoices.map((invoice) => (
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
    </View>
  );
}
