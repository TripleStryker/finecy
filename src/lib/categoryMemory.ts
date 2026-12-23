import type { CategoryIndex } from './categoryIndex.ts';
import type { DraftItem, ReceiptDraft } from './receiptDraft.ts';
import { placeKey } from './spending.ts';

/** Where this person last moved an item, or everything from a place. */
export type Remembered = {
  kind: string; // 'item' or 'place'
  key: string;
  label: string;
  category_id: string;
  always: boolean; // true once the person agreed to stop being asked
};

/** What to store after saving. A null category forgets the entry. */
export type Lesson = Omit<Remembered, 'category_id'> & {
  category_id: string | null;
};

/** Shown beside an item, or above the items for a whole place, until it is answered. */
export type MemoryQuestion = {
  key: string;
  label: string;
  exact: boolean;
  answer: 'none' | 'always';
};

const SIMILAR_ENOUGH = 0.7;

/** Drops sizes, weights, prices, accents and punctuation: "KALEV Šokolaad 100g" is "kalev sokolaad". */
export const itemKey = (title: string) => {
  const plain = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
  const words = plain
    .replace(
      /\d+([.,]\d+)?\s*(kg|g|mg|l|ml|cl|dl|tk|pcs|x|%)?(?=[^a-z]|$)/g,
      ' ',
    )
    .replace(/[!-/:-@[-`{-~]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  return (words.join(' ') || plain.trim()).slice(0, 200);
};

const pairs = (text: string) => {
  const found = new Map<string, number>();

  for (let i = 0; i < text.length - 1; i += 1) {
    const pair = text.slice(i, i + 2);

    found.set(pair, (found.get(pair) ?? 0) + 1);
  }

  return found;
};

/** 1 for the same text, 0 for nothing in common: mostly the share of neighbouring letters in common. */
export const similarity = (a: string, b: string) => {
  if (a === b) return 1;
  if (a.length < 4 || b.length < 4) return 0;

  // "kohuke" and "kohuke vanilje": one name is the other with more detail.
  if (`${a} `.startsWith(`${b} `) || `${b} `.startsWith(`${a} `)) return 0.9;

  const other = pairs(b);
  let shared = 0;

  for (const [pair, count] of pairs(a)) {
    shared += Math.min(count, other.get(pair) ?? 0);
  }

  return (2 * shared) / (a.length + b.length - 2);
};

const printedTitle = (item: DraftItem) => item.originalTitle ?? item.title;

const isSorted = (item: DraftItem) =>
  !item.omitted &&
  item.categoryId !== 'adjustment' &&
  item.categoryId !== 'deposits' &&
  !!printedTitle(item).trim();

/**
 * Puts scanned items where the person put them before. The same item comes first, then the
 * same place, then a similar item. Only an exact match the person agreed to is applied silently.
 */
export function applyMemory(
  draft: ReceiptDraft,
  memory: Remembered[],
  categories: CategoryIndex,
): ReceiptDraft {
  const usable = memory.filter(({ category_id }) => {
    const category = categories.get(category_id);

    return !!category && !category.archived;
  });
  const items = usable.filter((entry) => entry.kind === 'item');
  const place = usable.find(
    (entry) =>
      entry.kind === 'place' &&
      !!draft.merchant &&
      entry.key === placeKey(draft.merchant),
  );
  let placeUsed = false;

  const sorted = draft.items.map((item): DraftItem => {
    if (!isSorted(item)) return item;

    const key = itemKey(printedTitle(item));
    const exact = items.find((entry) => entry.key === key);

    if (!exact && place) {
      placeUsed = true;

      return {
        ...item,
        categoryId: place.category_id,
        startCategoryId: place.category_id,
      };
    }

    const [similar] = exact
      ? []
      : items
          .map((entry) => ({ entry, score: similarity(entry.key, key) }))
          .filter(({ score }) => score >= SIMILAR_ENOUGH)
          .sort((a, b) => b.score - a.score);
    const match = exact ?? similar?.entry;

    // A similar item the scanner already put in the same place needs no question.
    if (!match || (!exact && match.category_id === item.categoryId)) {
      return item;
    }

    return {
      ...item,
      categoryId: match.category_id,
      startCategoryId: match.category_id,
      question:
        exact?.always === true
          ? undefined
          : { key, label: match.label, exact: !!exact, answer: 'none' },
    };
  });

  return {
    ...draft,
    items: sorted,
    placeQuestion:
      place && placeUsed && !place.always
        ? {
            key: place.key,
            label: place.label,
            exact: true,
            answer: 'none',
            categoryId: place.category_id,
          }
        : undefined,
  };
}

/** Undoes a remembered category the person does not want, back to what the scanner chose. */
export const declineItem = (item: DraftItem): Partial<DraftItem> => ({
  categoryId: item.scannedCategoryId ?? item.categoryId,
  startCategoryId: item.scannedCategoryId ?? item.categoryId,
  question: undefined,
  forget: item.question?.exact ? item.question.key : undefined,
});

export const declinePlace = (draft: ReceiptDraft): Partial<ReceiptDraft> => ({
  placeQuestion: undefined,
  forgetPlace: draft.placeQuestion?.key,
  items: draft.items.map((item) =>
    draft.placeQuestion &&
    !item.question &&
    item.scannedCategoryId &&
    item.categoryId === draft.placeQuestion.categoryId
      ? {
          ...item,
          categoryId: item.scannedCategoryId,
          startCategoryId: item.scannedCategoryId,
        }
      : item,
  ),
});

/** What the person taught the app on this receipt: corrections, and answers to its questions. */
export function lessonsFrom(
  draft: ReceiptDraft,
  categories: CategoryIndex,
): Lesson[] {
  // An entry typed by hand has no suggestion to correct.
  if (draft.version === 0 && !draft.scanId) return [];

  const items = draft.items.filter(isSorted);
  const changed = items.filter(
    (item) => item.categoryId && item.categoryId !== item.startCategoryId,
  );
  const lessons = new Map<string, Lesson>();
  const add = (lesson: Lesson) =>
    lessons.set(`${lesson.kind}:${lesson.key}`, lesson);
  const forget = (kind: string, key: string) =>
    add({ kind, key, label: key, category_id: null, always: false });

  if (draft.forgetPlace) forget('place', draft.forgetPlace);
  if (draft.placeQuestion?.answer === 'always') {
    add({
      kind: 'place',
      key: draft.placeQuestion.key,
      label: draft.placeQuestion.label,
      category_id: draft.placeQuestion.categoryId,
      always: true,
    });
  }

  // A whole receipt moved to a category such as Food delivery says something about the place.
  // A shop receipt with only sweets says nothing about the shop, so groups are not used for this.
  const target = changed[0]?.categoryId;
  const isPlace =
    !!target &&
    !!placeKey(draft.merchant) &&
    items.every((item) => item.categoryId === target) &&
    categories.get(target)?.parentId === null &&
    categories.children(target).every((child) => child.own);

  if (isPlace) {
    add({
      kind: 'place',
      key: placeKey(draft.merchant).slice(0, 200),
      label: draft.merchant.trim(),
      category_id: target,
      always: false,
    });
  }

  for (const item of items) {
    const key = itemKey(printedTitle(item));
    const entry = {
      kind: 'item',
      key,
      label: printedTitle(item).trim(),
      category_id: item.categoryId,
    };

    if (item.forget) forget('item', item.forget);
    if (changed.includes(item)) {
      // With a new place entry, an older entry for the item must not win over it.
      if (isPlace) forget('item', key);
      else add({ ...entry, always: false });
    } else if (item.question?.answer === 'always') {
      add({ ...entry, always: true });
    }
  }

  return [...lessons.values()];
}
