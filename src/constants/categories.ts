import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const ICONS: Record<string, IconName> = {
  food: 'basket-outline',
  vegetables: 'carrot',
  fruit: 'food-apple-outline',
  meat: 'food-steak',
  fish: 'fish',
  dairy_eggs: 'cheese',
  bread: 'bread-slice-outline',
  pantry: 'pasta',
  ready_meals: 'pot-steam-outline',
  sweets: 'candy-outline',
  snacks: 'popcorn',
  drinks: 'cup-outline',
  alcohol: 'glass-wine',

  food_delivery: 'moped-outline',
  eating_out: 'silverware-fork-knife',

  transport: 'bus',
  fuel: 'gas-station-outline',
  tickets_taxi: 'taxi',
  parking_fines: 'parking',
  vehicle_costs: 'car-wrench',

  health: 'heart-outline',
  medicine: 'pill',
  care_services: 'stethoscope',

  shopping: 'shopping-outline',
  household: 'spray-bottle',
  personal_care: 'lotion-outline',
  clothing: 'tshirt-crew-outline',
  electronics: 'laptop',
  home_garden: 'sofa-outline',

  leisure: 'emoticon-happy-outline',
  events: 'ticket-confirmation-outline',
  hobbies_books: 'book-open-page-variant-outline',

  deposits: 'bottle-soda-classic-outline',
  other: 'folder-outline',
  tobacco: 'smoking',
  services_fees: 'receipt',
  adjustment: 'scale-balance',
};

/** The icon of a category. A group a person made looks like the category it belongs to. */
export const categoryIcon = (id: string, mainId: string): IconName =>
  ICONS[id] ?? ICONS[mainId] ?? 'tag-outline';
