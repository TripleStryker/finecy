import BodyText from '@/components/BodyText';
import CategoryItem from '@/components/CategoryItem';
import SavedItemPicker from '@/components/SavedItemPicker';
import Fonts from '@/constants/Fonts';
import getInvoiceDate from '@/helpers/getInvoiceDate';
import getInvoiceTotal from '@/helpers/getInvoiceTotal';
import useInvoices from '@/hooks/useInvoices';
import { supabase } from '@/lib/supabase';
import IconSize from '@/svg/enums/IconSize';
import CloseIcon from '@/svg/icons/CloseIcon';
import type { CategoryGroup, Item } from '@/types/Invoice';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Toast } from 'toastify-react-native';

export default function InvoicePage() {
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();

  const { invoices, changeItems, changeName } = useInvoices();

  const [selected, setSelected] = useState<{ item: Item; category: string }>();

  const invoice = invoices.find((i) => String(i.id) === id);

  const [name, setName] = useState<string>();

  // Hiding the keyboard with the back button does not end the editing itself
  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidHide', Keyboard.dismiss);

    return () => listener.remove();
  }, []);

  const saveName = async () => {
    const newName = name?.trim();

    setName(undefined);

    if (invoice && newName && newName !== invoice.name) {
      await changeName(invoice, newName);
    }
  };

  // The Dashboard loads the receipts again, so the name has to be saved first
  const close = () => saveName().then(() => router.back());

  const deleteInvoice = () => {
    // Without the select a blocked delete would not return an error
    supabase
      .from('invoices')
      .delete()
      .eq('id', Number(id))
      .select('id')
      .single()
      .then(({ error }) => {
        if (error) {
          console.error('Error deleting invoice', error);

          Toast.show({
            type: 'error',
            text1: 'Receipt was not deleted',
            text2: error.message,
          });
        } else {
          router.back();
        }
      });
  };

  const confirmDelete = () => {
    if (!invoice) {
      return;
    }

    Alert.alert(
      `Delete "${invoice.name}"?`,
      `${getInvoiceDate(invoice)}, ${getInvoiceTotal(invoice).toFixed(2)}€. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: deleteInvoice },
      ],
    );
  };

  return (
    <View
      style={{
        backgroundColor: '#1B2128',
        flex: 1,
        paddingTop: insets.top,
      }}
    >
      <StatusBar style="light" />

      <View style={styles.header}>
        <Pressable style={{ padding: 4 }} onPress={close}>
          <CloseIcon size={IconSize.MD} />
        </Pressable>

        <Pressable style={{ padding: 8 }} onPress={confirmDelete}>
          <BodyText style={{ color: '#F97066' }}>Delete</BodyText>
        </Pressable>
      </View>

      {invoice && (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        >
          <View style={styles.info}>
            <View style={{ flex: 1 }}>
              <TextInput
                value={name ?? invoice.name ?? ''}
                onChangeText={setName}
                onBlur={saveName}
                multiline
                submitBehavior="blurAndSubmit"
                style={[styles.title, { padding: 0 }]}
                placeholder="Shop name"
                placeholderTextColor="#666F76"
              />
              <BodyText style={styles.hint}>{getInvoiceDate(invoice)}</BodyText>
              {invoice.note && (
                <BodyText style={styles.hint}>{invoice.note}</BodyText>
              )}
            </View>

            <BodyText style={styles.title}>
              {getInvoiceTotal(invoice).toFixed(2)}€
            </BodyText>
          </View>

          <BodyText style={[styles.hint, { padding: 24, paddingBottom: 8 }]}>
            Tap the shop name or a product to change it
          </BodyText>

          {(invoice.categories as CategoryGroup[]).map((category) => (
            <CategoryItem
              key={category.name}
              name={category.name}
              items={category.items}
              onSelectItem={(item) =>
                setSelected({ item, category: category.name })
              }
            />
          ))}
        </ScrollView>
      )}

      {selected && (
        <SavedItemPicker
          item={selected.item}
          category={selected.category}
          changeItems={changeItems}
          onClose={() => setSelected(undefined)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    paddingHorizontal: 16,
    paddingVertical: 8,

    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
  },
  info: {
    flexDirection: 'row',
    gap: 16,

    paddingHorizontal: 24,
    paddingVertical: 16,

    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
  },
  title: {
    color: '#D0D5DD',
    fontFamily: Fonts.Inter700,
    fontSize: 18,
  },
  hint: {
    color: '#9BA2AA',
  },
});
