// The built-in categories, shared by the app and the scanner. The ids match the categories
// table and never change, even if a name does. There are two levels: category and subcategory.
// `hint` tells the scanner what belongs there.

type Category = {
  id: string;
  name: string;
  hint?: string;
  children?: { id: string; name: string; hint: string }[];
};

export const TAXONOMY: Category[] = [
  {
    id: 'food',
    name: 'Groceries',
    hint: 'food and drink from a shop to take home, only if no subcategory fits',
    children: [
      {
        id: 'vegetables',
        name: 'Vegetables',
        hint: 'fresh or frozen vegetables, potatoes, mushrooms, salad, herbs',
      },
      { id: 'fruit', name: 'Fruit', hint: 'fresh or frozen fruit and berries' },
      { id: 'meat', name: 'Meat', hint: 'meat, poultry, sausages, ham' },
      { id: 'fish', name: 'Fish', hint: 'fish and seafood' },
      {
        id: 'dairy_eggs',
        name: 'Dairy and eggs',
        hint: 'milk, cheese, yoghurt, butter, eggs, plant-based milk',
      },
      { id: 'bread', name: 'Bread', hint: 'bread, rolls and savoury bakery' },
      {
        id: 'pantry',
        name: 'Pantry',
        hint: 'pasta, rice, flour, cereal, tinned food, oil, sauces, spices, spreads',
      },
      {
        id: 'ready_meals',
        name: 'Ready meals',
        hint: 'prepared or frozen meals, soups, sandwiches and salads from a shop',
      },
      {
        id: 'sweets',
        name: 'Sweets',
        hint: 'chocolate, candy, biscuits, cakes, sweet pastries, ice cream, curd snacks (kohuke), desserts',
      },
      {
        id: 'snacks',
        name: 'Snacks and crisps',
        hint: 'crisps, nuts, popcorn, salty snacks',
      },
      {
        id: 'drinks',
        name: 'Drinks',
        hint: 'water, juice, soft drinks, energy drinks, coffee, tea',
      },
      {
        id: 'alcohol',
        name: 'Alcohol',
        hint: 'alcoholic drinks from a shop, and alcohol-free beer or wine',
      },
    ],
  },
  {
    id: 'food_delivery',
    name: 'Food delivery',
    hint: 'meals ordered for delivery or takeaway, for example from pizza, kebab, burger or sushi places, Wolt or Bolt Food',
  },
  {
    id: 'eating_out',
    name: 'Eating out',
    hint: 'meals, drinks and coffee served in a restaurant, cafe, bar or canteen',
  },
  {
    id: 'transport',
    name: 'Transport',
    hint: 'only if no subcategory fits',
    children: [
      { id: 'fuel', name: 'Fuel and charging', hint: 'fuel, EV charging' },
      {
        id: 'tickets_taxi',
        name: 'Tickets and taxi',
        hint: 'bus, train, ferry, plane, taxi, scooter or car hire',
      },
      {
        id: 'parking_fines',
        name: 'Parking and fines',
        hint: 'parking fees, parking penalties, traffic fines, tolls',
      },
      {
        id: 'vehicle_costs',
        name: 'Car costs',
        hint: 'car wash, parts, repair, washer fluid',
      },
    ],
  },
  {
    id: 'health',
    name: 'Health',
    hint: 'only if no subcategory fits',
    children: [
      {
        id: 'medicine',
        name: 'Medicine',
        hint: 'medicines, vitamins, bandages, tests',
      },
      {
        id: 'care_services',
        name: 'Doctor and care',
        hint: 'doctor, dentist, optician, glasses',
      },
    ],
  },
  {
    id: 'shopping',
    name: 'Shopping',
    hint: 'only if no subcategory fits',
    children: [
      {
        id: 'household',
        name: 'Household',
        hint: 'cleaning products, paper goods, carrier bags, batteries, bulbs, pet supplies',
      },
      {
        id: 'personal_care',
        name: 'Personal care',
        hint: 'soap, shampoo, toothpaste, cosmetics, nappies, haircuts',
      },
      { id: 'clothing', name: 'Clothing', hint: 'clothes, shoes, accessories' },
      {
        id: 'electronics',
        name: 'Electronics',
        hint: 'devices, cables, appliances',
      },
      {
        id: 'home_garden',
        name: 'Home and garden',
        hint: 'furniture, tools, building materials, plants, kitchenware',
      },
    ],
  },
  {
    id: 'leisure',
    name: 'Leisure',
    hint: 'only if no subcategory fits',
    children: [
      {
        id: 'events',
        name: 'Events',
        hint: 'cinema, concert, museum, sports entry',
      },
      {
        id: 'hobbies_books',
        name: 'Hobbies and books',
        hint: 'books, games, toys, sports and craft goods',
      },
    ],
  },
  {
    id: 'other',
    name: 'Other',
    hint: 'the text does not show what was bought, or nothing above fits',
    children: [
      { id: 'tobacco', name: 'Tobacco', hint: 'tobacco and nicotine products' },
      {
        id: 'services_fees',
        name: 'Services and fees',
        hint: 'postage, gift cards, fees and services not listed above',
      },
    ],
  },
  {
    id: 'deposits',
    name: 'Deposits',
    hint: 'bottle and can deposits, charged or returned',
  },
  { id: 'adjustment', name: 'Adjustment' }, // made by the app, never by the scanner
];

export type SelectableCategory = {
  id: string;
  name: string;
  parentId: string | null;
  hint?: string;
};

export const ALL_CATEGORIES: SelectableCategory[] = TAXONOMY.flatMap(
  ({ children = [], ...parent }) => [
    { ...parent, parentId: null },
    ...children.map((child) => ({ ...child, parentId: parent.id })),
  ],
);

const byId = new Map(ALL_CATEGORIES.map((entry) => [entry.id, entry]));

export const categoryName = (id: string) => byId.get(id)?.name ?? 'Other';

/** The main category an id belongs to. An id this version does not know counts as Other. */
export const mainCategory = (id: string) => {
  const entry = byId.get(id);

  return entry ? (entry.parentId ?? entry.id) : 'other';
};

export const subcategories = (id: string) =>
  TAXONOMY.find((entry) => entry.id === id)?.children ?? [];
