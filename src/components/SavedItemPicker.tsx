import CategoryPicker from '@/components/CategoryPicker';
import { rememberProduct } from '@/helpers/productMemory';
import type { ChangeItems } from '@/hooks/useInvoices';
import type { Item } from '@/types/Invoice';

type SavedItemPickerProps = {
  item: Item;
  category: string;
  changeItems: ChangeItems;
  onClose: () => void;
};

// Changes a product that is already saved
export default function SavedItemPicker({
  item,
  category,
  changeItems,
  onClose,
}: SavedItemPickerProps) {
  return (
    <CategoryPicker
      item={item}
      current={category}
      onSelect={(to, changes) => {
        // Remembered for the next receipt with the same product
        if ('subcategory' in changes) {
          rememberProduct(item.title, {
            category: to,
            subcategory: changes.subcategory,
          });
        }

        changeItems(
          (i) => i === item,
          to,
          () => changes,
        );
        onClose();
      }}
      // Deleting a name does not change saved receipts
      onDelete={() => {}}
      onMove={(to, name, subcategory) => {
        changeItems(
          (i, current) =>
            current === name && (!subcategory || i.subcategory === subcategory),
          to,
          (i) => ({ subcategory: i.subcategory || name }),
        );
        onClose();
      }}
      onClose={onClose}
    />
  );
}
