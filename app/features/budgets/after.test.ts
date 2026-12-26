import { describe, expect, it } from 'vitest';
import { budgetAfter, budgetFor, coinLeft, type BudgetRow } from './after';

const PARENT: Record<string, string> = { kopi: 'makan', jajan: 'makan' };
const parentOf = (id: string) => PARENT[id] ?? null;
const rows: BudgetRow[] = [
  { category_id: null, limit: 5_000_000, spent: 3_000_000 },
  { category_id: 'makan', limit: 2_000_000, spent: 1_500_000 },
  { category_id: 'kopi', limit: 200_000, spent: 150_000 },
  { category_id: 'rumah', limit: 900_000, spent: 418_000 },
];

describe('budgetFor', () => {
  it('memakai budget subkategori sendiri lebih dulu', () => {
    expect(budgetFor(rows, 'kopi', parentOf)?.category_id).toBe('kopi');
  });
  it('subkategori tanpa budget jatuh ke induknya', () => {
    expect(budgetFor(rows, 'jajan', parentOf)?.category_id).toBe('makan');
  });
  it('tanpa budget atau tanpa kategori = null, bukan budget total', () => {
    expect(budgetFor(rows, 'transport', parentOf)).toBeNull();
    expect(budgetFor(rows, '', parentOf)).toBeNull();
  });
});

describe('budgetAfter', () => {
  it('mengurangi sisa dengan nominal yang sedang diisi', () => {
    expect(budgetAfter(rows, { categoryId: 'rumah', amount: 87_500 }, parentOf)).toEqual({
      categoryId: 'rumah',
      limit: 900_000,
      spent: 505_500,
      remaining: 394_500,
    });
  });
  it('sisa boleh negatif kalau lewat', () => {
    expect(budgetAfter(rows, { categoryId: 'kopi', amount: 80_000 }, parentOf)?.remaining).toBe(
      -30_000,
    );
  });
  it('mengubah transaksi: nominal lama tidak dihitung dua kali', () => {
    const counted = { categoryId: 'rumah', amount: 87_500 };
    const same = budgetAfter(rows, { categoryId: 'rumah', amount: 87_500 }, parentOf, counted);
    expect(same?.spent).toBe(418_000);
    const more = budgetAfter(rows, { categoryId: 'rumah', amount: 100_000 }, parentOf, counted);
    expect(more?.spent).toBe(430_500);
  });
  it('nominal lama di subkategori ikut dikeluarkan dari budget induk', () => {
    const counted = { categoryId: 'jajan', amount: 50_000 };
    expect(
      budgetAfter(rows, { categoryId: 'makan', amount: 50_000 }, parentOf, counted)?.spent,
    ).toBe(1_500_000);
  });
  it('pindah kategori: budget tujuan bertambah penuh', () => {
    const counted = { categoryId: 'rumah', amount: 87_500 };
    expect(
      budgetAfter(rows, { categoryId: 'makan', amount: 87_500 }, parentOf, counted)?.spent,
    ).toBe(1_587_500);
  });
  it('nominal lama di induk tidak mengurangi budget subkategori', () => {
    const counted = { categoryId: 'makan', amount: 50_000 };
    expect(
      budgetAfter(rows, { categoryId: 'kopi', amount: 10_000 }, parentOf, counted)?.spent,
    ).toBe(160_000);
  });
  it('kategori tanpa budget = null', () => {
    expect(budgetAfter(rows, { categoryId: 'transport', amount: 1 }, parentOf)).toBeNull();
  });
});

describe('coinLeft', () => {
  it('dibatasi 0 sampai 1', () => {
    expect(coinLeft({ limit: 100, remaining: 40 })).toBe(0.4);
    expect(coinLeft({ limit: 100, remaining: -5 })).toBe(0);
    expect(coinLeft({ limit: 100, remaining: 130 })).toBe(1);
    expect(coinLeft({ limit: 0, remaining: 0 })).toBe(0);
  });
});
