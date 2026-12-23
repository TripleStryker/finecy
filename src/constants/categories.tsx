import type IconProps from '@/svg/types/IconProps';
import CartIcon from '@/svg/icons/CartIcon';
import FolderIcon from '@/svg/icons/FolderIcon';
import FoodIcon from '@/svg/icons/FoodIcon';
import HeartIcon from '@/svg/icons/HeartIcon';
import SmileyIcon from '@/svg/icons/SmileyIcon';
import TransportIcon from '@/svg/icons/TransportIcon';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ComponentType } from 'react';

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

const OWN_COLORS = ['#C11574', '#175CD3', '#4E5BA6', '#087443', '#9E77ED'];
const OwnIcon = ionicon('pricetag-outline');

/** The look of a main category. One a person made gets a colour that never changes. */
export const categoryLook = (mainId: string) =>
  LOOKS[mainId] ?? {
    color:
      OWN_COLORS[
        [...mainId].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
          OWN_COLORS.length
      ],
    Icon: OwnIcon,
  };
