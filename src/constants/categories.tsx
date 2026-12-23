import CartIcon from '@/svg/icons/CartIcon';
import FolderIcon from '@/svg/icons/FolderIcon';
import FoodIcon from '@/svg/icons/FoodIcon';
import HeartIcon from '@/svg/icons/HeartIcon';
import SmileyIcon from '@/svg/icons/SmileyIcon';
import TransportIcon from '@/svg/icons/TransportIcon';

// The built-in categories. The ids match the categories table.
export const CATEGORIES = [
  { id: 'food', name: 'Food', color: '#FF8902', Icon: FoodIcon },
  { id: 'transport', name: 'Transport', color: '#005CD4', Icon: TransportIcon },
  { id: 'health', name: 'Health', color: '#D13241', Icon: HeartIcon },
  { id: 'shopping', name: 'Shopping', color: '#0B6E4A', Icon: CartIcon },
  { id: 'leisure', name: 'Leisure', color: '#FE580C', Icon: SmileyIcon },
  { id: 'deposits', name: 'Deposits', color: '#0E7490', Icon: FolderIcon },
  { id: 'other', name: 'Other', color: '#666F76', Icon: FolderIcon },
  { id: 'adjustment', name: 'Adjustment', color: '#475467', Icon: FolderIcon },
];

export const categoryById = (id: string) =>
  CATEGORIES.find((category) => category.id === id) ??
  CATEGORIES.find((category) => category.id === 'other')!;
