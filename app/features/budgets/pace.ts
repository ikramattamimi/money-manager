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

export interface BudgetTotal {
  limit: number;
  spent: number;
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
 * Selisih laju belanja dari jatah harian, dalam hari: 4 = hemat 4 hari,
 * −3 = boros 3 hari. Uang yang terpakai dibaca sebagai "sudah sampai hari
 * ke berapa", lalu dibandingkan dengan hari ini (`day`, mulai 1).
 */
export function paceDays(total: BudgetTotal, day: number, days: number): number | null {
  if (total.limit <= 0 || day < 1 || day > days) return null;
  return day - Math.round((total.spent / total.limit) * days);
}

/** "hemat 4 hari", "boros 3 hari", "pas jatah harian" */
export function paceLabel(pace: number | null): string {
  if (pace === null) return '';
  if (pace === 0) return 'pas jatah harian';
  return `${pace > 0 ? 'hemat' : 'boros'} ${Math.abs(pace)} hari`;
}
