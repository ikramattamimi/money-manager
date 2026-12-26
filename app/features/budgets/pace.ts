/*
 * Budget total satu periode dan lajunya dalam hari. Dipakai kepala Transaksi
 * dan tab Budget supaya angka "sisa" selalu sama. Fungsi murni.
 */

/** null = budget total (tipe hasil generate RPC tidak mencatat null-nya) */
interface Row {
  category_id: string | null;
  limit: number;
  spent: number;
}

export interface BudgetAmounts {
  limit: number;
  spent: number;
}

export interface BudgetTotal extends BudgetAmounts {
  remaining: number;
}

/** Budget total; belum diatur = jumlah semua budget kategori; tanpa budget = null */
export function budgetTotal(views: readonly Row[]): BudgetTotal | null {
  const own = views.find((v) => !v.category_id);
  const rows = own ? [own] : views;
  if (!rows.length) return null;
  const limit = rows.reduce((s, v) => s + v.limit, 0);
  const spent = rows.reduce((s, v) => s + v.spent, 0);
  return { limit, spent, remaining: limit - spent };
}

/**
 * Hari ke berapa yang sudah dicapai uangnya kalau jatah dibagi rata per hari.
 * Lewat budget = selalu setelah hari terakhir, walau lewatnya hanya sedikit.
 */
export function reachedDay({ limit, spent }: BudgetAmounts, days: number): number {
  if (spent <= 0) return 0;
  const n = limit > 0 ? Math.round((spent / limit) * days) : days + 1;
  return spent > limit ? Math.max(days + 1, n) : n;
}

/**
 * Selisih laju belanja dari jatah harian, dalam hari: 4 = hemat 4 hari,
 * −3 = boros 3 hari. Uang yang terpakai dibaca sebagai "sudah sampai hari
 * ke berapa", lalu dibandingkan dengan hari ini (`day`, mulai 1).
 */
export function paceDays(total: BudgetAmounts, day: number, days: number): number | null {
  if (total.limit <= 0 || day < 1 || day > days) return null;
  return day - reachedDay(total, days);
}

const round100 = (n: number) => Math.round(n / 100) * 100;

/** Jatah rata per hari satu periode, dibulatkan ke ratusan */
export const dailyShare = (limit: number, days: number) => round100(limit / Math.max(1, days));

/** Sisa budget dibagi hari yang masih tersisa sesudah hari ini; 0 kalau sudah habis */
export function dailyLeft(remaining: number, day: number, days: number): number {
  return remaining > 0 ? Math.floor(remaining / Math.max(1, days - day) / 100) * 100 : 0;
}

/** "hemat 4 hari", "boros 3 hari", "pas jatah harian"; lebih dari setahun ditulis "365+" */
export function paceLabel(pace: number | null): string {
  if (pace === null) return '';
  if (pace === 0) return 'pas jatah harian';
  const n = Math.abs(pace);
  return `${pace > 0 ? 'hemat' : 'boros'} ${n > 365 ? '365+' : n} hari`;
}
