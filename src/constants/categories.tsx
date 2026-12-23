import type IconProps from '@/svg/types/IconProps';
import CartIcon from '@/svg/icons/CartIcon';
import FolderIcon from '@/svg/icons/FolderIcon';
import FoodIcon from '@/svg/icons/FoodIcon';
import HeartIcon from '@/svg/icons/HeartIcon';
import SmileyIcon from '@/svg/icons/SmileyIcon';
import TransportIcon from '@/svg/icons/TransportIcon';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ComponentType } from 'react';
import { mainCategory } from '../../supabase/functions/scan-receipt/categories';

const ionicon = (name: ComponentProps<typeof Ionicons>['name']) =>
  function CategoryIonicon({ size, color }: IconProps) {
    return <Ionicons name={name} size={size} color={color} />;
  };

// How each main category looks. Subcategories look like the category they belong to.
const LOOKS: Record<string, { color: string; Icon: ComponentType<IconProps> }> =
  {
    food: { color: '#0B6E4A', Icon: ionicon('basket-outline') },
    food_delivery: { color: '#FF8902', Icon: ionicon('bicycle') },
    eating_out: { color: '#B54708', Icon: FoodIcon },
    transport: { color: '#005CD4', Icon: TransportIcon },
    health: { color: '#D13241', Icon: HeartIcon },
    shopping: { color: '#7A5AF8', Icon: CartIcon },
    leisure: { color: '#FE580C', Icon: SmileyIcon },
    deposits: { color: '#0E7490', Icon: FolderIcon },
    other: { color: '#666F76', Icon: FolderIcon },
    adjustment: { color: '#475467', Icon: FolderIcon },
  };

export const categoryLook = (id: string) =>
  LOOKS[mainCategory(id)] ?? LOOKS.other;
