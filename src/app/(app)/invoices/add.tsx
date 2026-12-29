import { storage } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import IconSize from '@/svg/enums/IconSize';
import CalendarIcon from '@/svg/icons/CalendarIcon';
import CloseIcon from '@/svg/icons/CloseIcon';
import EurCurrencyIcon from '@/svg/icons/EurCurrencyIcon';
import NoteIcon from '@/svg/icons/NoteIcon';
import BodyText from '@/components/BodyText';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Modal,
  Pressable,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import DateTimePicker, { useDefaultStyles } from 'react-native-ui-datepicker';
import { Toast } from 'toastify-react-native';
import type Invoice from '@/types/Invoice';
import type { CategoryGroup, Item } from '@/types/Invoice';
import Category from '@/enums/Category';
import type InvoiceInfoExtractorPayload from '@/types/InvoiceInfoExtractorPayload';
import CategoryItem from '@/components/CategoryItem';
import CategoryPicker from '@/components/CategoryPicker';
import Fonts from '@/constants/Fonts';
import capitalizeFirstLetter from '@/helpers/capitalizeFirstLetter';
import moveItem from '@/helpers/moveItem';
import { getRememberedProduct, rememberProduct } from '@/helpers/productMemory';

type Transaction = Invoice & {
  name?: string;
  note?: string;
  invoice_image_path?: string;
};

const formatInvoiceDateAndTimeToDateObject = (
  invoice_date: string,
  invoice_time: string,
) => {
  // invoice_date is in format DD.MM.YYYY
  const [day, month, year] = invoice_date.split('.');

  const fullYear = year?.length === 2 ? `20${year}` : year;

  const isoString = `${fullYear}-${month}-${day}T${invoice_time}`;

  return new Date(isoString);
};

// A receipt without products, such as a bank slip, gets one line with the total,
// so that it can also have a category
const getCategories = (data?: Invoice): CategoryGroup[] => {
  const categories = data?.categories || [];

  if (categories.some(({ items }) => items.length > 0) || !data?.total) {
    return categories;
  }

  return [
    {
      name: Category.Other,
      items: [
        {
          title: data.seller?.name || 'Receipt',
          quantity: 1,
          total_price: data.total,
        },
      ],
    },
  ];
};

// Puts the products that the user has agreed to always put in the same place
const applyRememberedProducts = (categories: CategoryGroup[]) =>
  categories
    .flatMap((category) => category.items)
    .reduce((acc, item) => {
      const remembered = getRememberedProduct(item.title);

      return remembered?.always
        ? moveItem(acc, item, remembered.category, {
            subcategory: remembered.subcategory,
          })
        : acc;
    }, categories);

// Products that the AI could not place or that the user has placed elsewhere before
const getQuestions = (categories: CategoryGroup[]) => {
  const customCategories =
    storage.getObject<string[]>('customCategories') || [];

  return categories.flatMap(({ name, items }) =>
    items.filter((item) => {
      const remembered = getRememberedProduct(item.title);

      if (remembered) {
        return (
          !remembered.always &&
          (remembered.category !== name ||
            remembered.subcategory !== item.subcategory)
        );
      }

      return !item.subcategory && !customCategories.includes(name);
    }),
  );
};

export default function AddInvoicePage() {
  const insets = useSafeAreaInsets();

  const detectedPayload = storage.getObject<InvoiceInfoExtractorPayload>(
    'detectedInvoicePayload',
  );

  const [invoice, setInvoice] = useState<Transaction>({
    ...detectedPayload?.invoiceData,

    categories: applyRememberedProducts(
      getCategories(detectedPayload?.invoiceData),
    ),

    seller: {
      ...detectedPayload?.invoiceData.seller,
      name: detectedPayload?.invoiceData.seller?.name || '',
    },

    total: detectedPayload?.invoiceData.total || 0,
    currency: detectedPayload?.invoiceData.currency || 'EUR',

    name:
      detectedPayload?.invoiceData.seller?.name ||
      `Invoice #${detectedPayload?.invoiceData.invoice_number || '123'}`,

    invoice_date:
      detectedPayload?.invoiceData.invoice_date ||
      new Date().toLocaleDateString('et-EE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    invoice_time: detectedPayload?.invoiceData.invoice_time || '12:00',

    note: '',

    invoice_image_path: detectedPayload?.storageData.path,
  });

  const [saving, setSaving] = useState(false);

  const [datePickerVisible, setDatePickerVisible] = useState(false);

  const datetimePickerDefaultStyles = useDefaultStyles('dark');

  const { profile } = useAuth();

  const [selected, setSelected] = useState<{ item: Item; category: string }>();

  const changeCategory = (item: Item, to: string, changes: Partial<Item>) =>
    setInvoice((prev) => ({
      ...prev,
      categories: moveItem(prev.categories || [], item, to, changes),
    }));

  const [questions, setQuestions] = useState(() =>
    getQuestions(invoice.categories || []),
  );

  const closePicker = () => {
    setQuestions((prev) => prev.filter((item) => item !== selected?.item));
    setSelected(undefined);
  };

  // Asks about the unclear products one by one
  useEffect(() => {
    const [item] = questions;

    if (!item) {
      return;
    }

    const next = () => setQuestions((prev) => prev.slice(1));

    const category = invoice.categories?.find(({ items }) =>
      items.includes(item),
    )?.name;

    if (!category) {
      next();
      return;
    }

    const remembered = getRememberedProduct(item.title);

    if (!remembered) {
      setSelected({ item, category });
      return;
    }

    const place = [
      capitalizeFirstLetter(remembered.category),
      remembered.subcategory,
    ]
      .filter(Boolean)
      .join(' > ');

    Alert.alert(
      `Always put "${item.title}" in ${place}?`,
      'You put this product there last time.',
      [
        { text: 'No', onPress: () => setSelected({ item, category }) },
        {
          text: 'Always',
          onPress: () => {
            rememberProduct(item.title, { ...remembered, always: true });
            changeCategory(item, remembered.category, {
              subcategory: remembered.subcategory,
            });
            next();
          },
        },
      ],
      { cancelable: false },
    );
    // Only a new question should open the next window
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions]);

  // Changes all products of a deleted or moved category
  const changeItems = (
    name: string,
    subcategory: string | undefined,
    change: (item: Item) => void,
  ) => {
    const items =
      invoice.categories
        ?.find((category) => category.name === name)
        ?.items.filter((i) => !subcategory || i.subcategory === subcategory) ||
      [];

    items.forEach(change);

    if (selected && items.includes(selected.item)) {
      closePicker();
    }
  };

  const save = () => {
    if (!profile) {
      supabase.auth.signOut().then(() => {
        router.replace('/auth/sign-in');
      });

      return;
    }

    const dateTime = formatInvoiceDateAndTimeToDateObject(
      invoice.invoice_date!,
      invoice.invoice_time!,
    );

    if (isNaN(dateTime.getTime())) {
      Toast.show({
        type: 'error',
        text1: 'Error saving invoice',
        text2: 'Date or time is not valid',
      });

      return;
    }

    console.log('Saving invoice', invoice);

    setSaving(true);

    // Without this the form stays locked when the server does not answer
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      setSaving(false);

      Toast.show({
        type: 'error',
        text1: 'No answer from the server',
        text2: 'Check the Dashboard, then try again',
      });
    }, 15000);

    supabase
      .from('invoices')
      .insert({
        user_id: profile.id,
        name: invoice.name as string,
        note: invoice.note,
        date_time: dateTime.toISOString(),
        categories: invoice.categories,
        picture_id: detectedPayload?.storageData.id,
        original_data: detectedPayload?.invoiceData,
      })
      .abortSignal(controller.signal)
      .then(({ error }) => {
        if (controller.signal.aborted) {
          return;
        }

        clearTimeout(timeout);
        setSaving(false);

        if (error) {
          console.error('Error saving invoice', error);

          Toast.show({
            type: 'error',
            text1: 'Error saving invoice',
            text2: error.message,
          });
        } else {
          console.log('Invoice saved successfully');

          Toast.show({
            type: 'success',
            text1: 'Invoice saved successfully',
          });

          const month = String(dateTime.getMonth() + 1).padStart(2, '0');

          router.replace({
            pathname: '/(app)/(tabs)',
            params: {
              saved: Date.now(),
              month: `${dateTime.getFullYear()}-${month}`,
            },
          });
        }
      });
  };

  // Products can be missing or misread, then their sum differs from the total
  const checkAndSave = () => {
    const products = (invoice.categories || [])
      .flatMap((category) => category.items)
      .reduce((acc, item) => acc + (item.total_price || 0), 0);

    const discounts = (invoice.discounts || []).reduce(
      (acc, discount) => acc + Math.abs(discount.amount || 0),
      0,
    );

    const total = invoice.total || 0;

    // Cash payments are rounded to 5 cents
    const matches = [products, products - discounts].some(
      (sum) => Math.abs(sum - total) < 0.051,
    );

    if (matches) {
      save();
      return;
    }

    Alert.alert(
      'Check the products',
      `The products add up to ${products.toFixed(2)}€, but the receipt total is ${total.toFixed(2)}€. A product may be missing or a price may be wrong.`,
      [
        { text: 'Go back', style: 'cancel' },
        { text: 'Save anyway', onPress: save },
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
        <Pressable
          style={{ padding: 4 }}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(app)/(tabs)/scanInvoice');
            }
          }}
          disabled={saving}
        >
          <CloseIcon size={IconSize.MD} />
        </Pressable>

        <Pressable
          style={styles.saveBtn}
          disabled={saving}
          onPress={checkAndSave}
        >
          <Text style={{ color: '#1B2128' }}>Save</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.fieldContainer}>
          <TextInput
            value={invoice.name}
            onChangeText={(text) => setInvoice({ ...invoice, name: text })}
            style={styles.fieldInput}
            placeholder="Invoice Name"
            placeholderTextColor="#666F76"
            readOnly={saving}
          />
        </View>

        <View style={styles.fieldContainer}>
          <TextInput
            readOnly
            value={invoice.total?.toString()}
            style={styles.fieldInput}
            keyboardType="numeric"
            placeholder="Total Amount"
            placeholderTextColor="#666F76"
          />

          <EurCurrencyIcon size={IconSize.MD} color="#9BA2AA" />
        </View>

        <View style={styles.fieldContainer}>
          <Pressable
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 16,

              minWidth: '100%',
              height: '100%',
            }}
            disabled={saving}
            onPress={() => setDatePickerVisible(true)}
          >
            <CalendarIcon size={IconSize.MD} color="#D0D5DD" />

            <BodyText
              style={{
                color: '#D0D5DD',
                fontFamily: Fonts.Inter700,
                fontSize: 16,
              }}
            >
              {invoice.invoice_date} {invoice.invoice_time?.slice(0, 5)}
            </BodyText>
          </Pressable>
        </View>

        <View
          style={{
            borderBottomWidth: 1,
            borderBottomColor: '#343B42',

            paddingVertical: 8,
          }}
        >
          <BodyText
            style={{
              color: '#9BA2AA',
              paddingHorizontal: 24,
              paddingBottom: 8,
            }}
          >
            Tap a product to change its name or category
          </BodyText>

          {invoice.categories?.map((category) => (
            <CategoryItem
              key={category.name}
              name={category.name}
              items={category.items}
              onSelectItem={(item) =>
                setSelected({ item, category: category.name })
              }
            />
          ))}
        </View>

        <View
          style={[
            styles.fieldContainer,
            { height: undefined, paddingVertical: 8 },
          ]}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <NoteIcon size={IconSize.MD} color="#D0D5DD" />

            <TextInput
              value={invoice.note}
              onChangeText={(text) => setInvoice({ ...invoice, note: text })}
              style={[styles.fieldInput]}
              placeholder="Add note"
              placeholderTextColor="#666F76"
              multiline
              readOnly={saving}
            />
          </View>
        </View>
      </ScrollView>

      {selected && (
        <CategoryPicker
          item={selected.item}
          current={selected.category}
          isQuestion={questions.includes(selected.item)}
          onSelect={(category, changes) => {
            // Remembered for the next receipt with the same product
            if ('subcategory' in changes) {
              rememberProduct(selected.item.title, {
                category,
                subcategory: changes.subcategory,
              });
            }

            changeCategory(selected.item, category, changes);
            closePicker();
          }}
          onDelete={(name, subcategory) =>
            changeItems(name, subcategory, (item) =>
              changeCategory(item, subcategory ? name : Category.Other, {
                subcategory: undefined,
              }),
            )
          }
          onMove={(to, name, subcategory) =>
            changeItems(name, subcategory, (item) =>
              changeCategory(item, to, {
                subcategory: item.subcategory || name,
              }),
            )
          }
          onClose={closePicker}
        />
      )}

      {datePickerVisible && (
        <Modal
          animationType="slide"
          transparent
          visible
          onRequestClose={() => setDatePickerVisible(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: `${'#1B2128'}AA`,
              padding: 16,
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onStartShouldSetResponder={() => {
              setDatePickerVisible(false);
              return true;
            }}
          >
            <DateTimePicker
              mode="single"
              calendar="gregory"
              date={formatInvoiceDateAndTimeToDateObject(
                invoice.invoice_date!,
                invoice.invoice_time!,
              )}
              timePicker
              containerHeight={300}
              style={{
                backgroundColor: `${'#01060D'}`,
                borderRadius: 16,
                paddingHorizontal: 16,
                paddingTop: 16,
              }}
              styles={{
                ...datetimePickerDefaultStyles,
                today: { backgroundColor: '#1B2128' },
                selected: { backgroundColor: '#0D6EFD' },
                selected_label: { color: 'white' },
              }}
              onChange={({ date }) => {
                setDatePickerVisible(false);

                const d = new Date(date as string);

                const formattedDate = d.toLocaleDateString('et-EE', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                });

                const formattedTime = d.toLocaleTimeString('et-EE', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                setInvoice((prev) => ({
                  ...prev,
                  invoice_date: formattedDate,
                  invoice_time: formattedTime,
                }));
              }}
            />
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 16,

    backgroundColor: '#1B2128',

    borderBottomWidth: 1,
    borderBottomColor: '#343B42',

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  saveBtn: {
    backgroundColor: '#5AA4FE',
    borderRadius: 8,

    paddingVertical: 12,
    paddingHorizontal: 20,
  },

  fieldContainer: {
    paddingHorizontal: 24,
    height: 60,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,

    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
  },
  fieldInput: {
    paddingVertical: 8,
    flex: 1,

    fontFamily: Fonts.Inter700,
    fontSize: 18,

    color: '#D0D5DD',
  },
});
