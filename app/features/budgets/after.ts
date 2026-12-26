import type { BudgetAmounts, BudgetTotal } from './pace';

/*
 * Sisa budget kategori sesudah transaksi yang sedang diisi di form catat.
 * Aturannya sama dengan RPC budget_period_status: budget induk menghitung
 * subkategorinya, dan nominal dipotong bagian yang sudah diganti. Fungsi murni.
 */

/** Budget satu periode; `category_id` null = budget total */
export interface BudgetRow extends BudgetAmounts {
  category_id: string | null;
}

export interface Spend {
  categoryId: string;
  /** Nominal bersih: sudah dikurangi yang diganti */
  amount: number;
}

export interface BudgetAfter extends BudgetTotal {
  /** Kategori pemilik budget; bisa induk dari kategori yang dipilih */
  categoryId: string;
}

type ParentOf = (categoryId: string) => string | null | undefined;

/** Budget yang menanggung kategori: miliknya sendiri, kalau tidak ada milik induknya */
export function budgetFor(
  rows: readonly BudgetRow[],
  categoryId: string,
  parentOf: ParentOf,
): BudgetRow | null {
  if (!categoryId) return null;
  const own = rows.find((r) => r.category_id === categoryId);
  if (own) return own;
  const parent = parentOf(categoryId);
  return (parent && rows.find((r) => r.category_id === parent)) || null;
}

/**
 * Sisa budget kalau `spend` dicatat. `counted` = transaksi yang sedang diubah
 * dan sudah ikut di `spent` periode ini; nominal lamanya dikeluarkan dulu
 * supaya tidak dihitung dua kali. Kategori tanpa budget = null.
 */
export function budgetAfter(
  rows: readonly BudgetRow[],
  spend: Spend,
  parentOf: ParentOf,
  counted: Spend | null = null,
): BudgetAfter | null {
  const row = budgetFor(rows, spend.categoryId, parentOf);
  if (!row?.category_id) return null;
  const id = row.category_id;
  const inside = !!counted && (counted.categoryId === id || parentOf(counted.categoryId) === id);
  const spent = row.spent - (inside ? counted.amount : 0) + spend.amount;
  return { categoryId: id, limit: row.limit, spent, remaining: row.limit - spent };
}

/** Bagian koin yang terlihat (0–1); budget nol atau sudah lewat = koin tersembunyi */
export function coinLeft({ limit, remaining }: Pick<BudgetTotal, 'limit' | 'remaining'>): number {
  return limit > 0 ? Math.min(1, Math.max(0, remaining / limit)) : 0;
}
