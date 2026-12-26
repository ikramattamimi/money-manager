import { describe, expect, it } from 'vitest';
import type { ImportCategory } from '#shared/types/import';
import { categoryNotices, matchCategories, type BookCategory } from './categoryMatch';

const imported = (key: string, name: string, parentKey: string | null = null): ImportCategory => ({
  key,
  kind: key.startsWith('income') ? 'income' : 'expense',
  name,
  emoji: '🥘',
  icon: 'tag',
  tone: 'r1',
  parentKey,
  count: 1,
});
const book = (
  id: string,
  name: string,
  parent_id: string | null = null,
  kind: BookCategory['kind'] = 'expense',
): BookCategory => ({ id, name, kind, parent_id, archived: false });

describe('matchCategories', () => {
  const food = imported('expense:food', 'Food');
  const snacks = imported('expense:food/snacks', 'Snacks', 'expense:food');

  it('mengenali nama yang diberi emoji, juga emoji yang berbeda', () => {
    expect(matchCategories([food], [book('a', '🍜 food')]).get(food.key)?.category.id).toBe('a');
    expect(matchCategories([food], [book('a', 'Food')]).get(food.key)?.category.id).toBe('a');
  });

  it('subkategori dicari di bawah induk yang cocok saja', () => {
    const rows = [
      book('a', '🥘 Food'),
      book('b', '🎁 Gift'),
      book('c', '🍟 Snacks', 'b'),
      book('d', '🍟 Snacks', 'a'),
    ];
    expect(matchCategories([food, snacks], rows).get(snacks.key)?.category.id).toBe('d');
    expect(matchCategories([food, snacks], rows.slice(0, 3)).has(snacks.key)).toBe(false);
  });

  it('jenis atau nama yang berbeda tetap kategori baru', () => {
    const rows = [book('a', '🥘 Food', null, 'income'), book('b', '🥘 Food Court')];
    expect(matchCategories([food, snacks], rows).size).toBe(0);
  });
});

describe('categoryNotices', () => {
  const food = imported('expense:food', 'Food');
  const snacks = imported('expense:food/snacks', 'Snacks', 'expense:food');
  const notices = (rows: BookCategory[]) =>
    categoryNotices([food, snacks], matchCategories([food, snacks], rows));

  it('kosong kalau tiap kategori cocok tepat satu dan aktif, atau masih baru', () => {
    expect(notices([book('a', '🥘 Food'), book('b', '🍟 Snacks', 'a')])).toEqual([]);
    expect(notices([])).toEqual([]);
  });

  it('kembaran: yang pertama dipakai, sisanya disebut', () => {
    expect(notices([book('a', '🥘 Food'), { ...book('b', 'Food'), archived: true }])).toEqual([
      {
        key: 'expense:food',
        name: 'Food',
        parent: null,
        used: { name: '🥘 Food', archived: false },
        twins: [{ name: 'Food', archived: true }],
      },
    ]);
  });

  it('kategori arsip yang terpilih, dengan nama induknya', () => {
    const rows = [book('a', '🥘 Food'), { ...book('b', '🍟 Snacks', 'a'), archived: true }];
    expect(notices(rows)).toMatchObject([
      { name: 'Snacks', parent: 'Food', used: { name: '🍟 Snacks', archived: true }, twins: [] },
    ]);
  });
});
