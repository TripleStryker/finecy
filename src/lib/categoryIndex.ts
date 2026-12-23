import {
  TAXONOMY,
  type OwnCategory as OwnActive,
} from '../../supabase/functions/scan-receipt/categories.ts';

export type OwnCategory = OwnActive & { archived: boolean };

export type Category = {
  id: string;
  name: string;
  parentId: string | null;
  archived: boolean;
  own: boolean;
};

/** The built-in categories together with the ones a person made. */
export function indexCategories(own: OwnCategory[] = []) {
  const ownMapped = own.map(
    ({ id, name, parent_id, archived }): Category => ({
      id,
      name,
      parentId: parent_id,
      archived,
      own: true,
    }),
  );
  const builtIn = TAXONOMY.flatMap(({ id, name, children = [] }) => [
    { id, name, parentId: null, archived: false, own: false },
    ...children.map((child) => ({
      id: child.id,
      name: child.name,
      parentId: id,
      archived: false,
      own: false,
    })),
  ]);
  const all: Category[] = [...builtIn, ...ownMapped];
  const byId = new Map(all.map((category) => [category.id, category]));
  const active = all.filter((category) => !category.archived);
  const mains = active.filter((category) => category.parentId === null);
  const isLast = ({ id }: Category) =>
    ['other', 'deposits', 'adjustment'].includes(id);

  return {
    all,
    get: (id: string) => byId.get(id),
    name: (id: string) => byId.get(id)?.name ?? 'Other',
    /** The main category an id belongs to. An id this version does not know counts as Other. */
    main: (id: string) => {
      const category = byId.get(id);

      return category ? (category.parentId ?? category.id) : 'other';
    },
    mains: [
      ...mains.filter((category) => !isLast(category)),
      ...mains.filter(isLast),
    ],
    children: (id: string) =>
      active.filter((category) => category.parentId === id),
  };
}

export type CategoryIndex = ReturnType<typeof indexCategories>;

export const BUILT_IN = indexCategories();
