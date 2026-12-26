import type { MonthBalance, MonthRef } from './months';

/*
 * Baris total di atas layar Akun: tiap total punya deret saldo 12 bulan untuk
 * grafiknya. Fungsi murni supaya bisa diuji tanpa Vue.
 */

/** Banyak bulan di grafik total */
export const CHART_MONTHS = 12;

/** Nomor urut bulan, supaya selisih dan geseran tinggal dijumlah */
export const monthIndex = (m: MonthRef): number => m.year * 12 + m.month - 1;
export const monthAt = (index: number): MonthRef => ({
  year: Math.floor(index / 12),
  month: (index % 12) + 1,
});

/**
 * Bulan terakhir di grafik yang memuat bulan `at`. Halaman dihitung mundur per 12
 * bulan dari bulan berjalan, bukan per tahun kalender: di bulan Januari grafik
 * tetap berisi setahun, tidak satu titik. Bulan mendatang jadi ujung grafiknya.
 */
export function windowEnd(at: number, current: number): number {
  if (at > current) return at;
  return current - Math.floor((current - at) / CHART_MONTHS) * CHART_MONTHS;
}

/** "2026", atau "2025–26" kalau grafiknya melewati pergantian tahun */
export function windowLabel(end: number): string {
  const from = monthAt(end - CHART_MONTHS + 1).year;
  const to = monthAt(end).year;
  return from === to ? String(to) : `${from}–${String(to).slice(2)}`;
}

/** Aset dan liabilitas dari sederet saldo; dua-duanya ditulis positif */
export function sumsOf(balances: readonly number[]): { assets: number; debts: number } {
  let assets = 0;
  let debts = 0;
  for (const b of balances) {
    if (b >= 0) assets += b;
    else debts -= b;
  }
  return { assets, debts };
}

/** Jumlah saldo akhir tiap bulan untuk sekumpulan akun */
export function seriesOf(
  accountIds: readonly string[],
  byAccount: ReadonlyMap<string, readonly MonthBalance[]>,
  count = CHART_MONTHS,
): number[] {
  return Array.from({ length: count }, (_, k) =>
    accountIds.reduce((sum, id) => sum + (byAccount.get(id)?.[k]?.end ?? 0), 0),
  );
}

/** Satu baris di AccountTotals */
export interface TotalRow {
  /** null = "Semua akun" */
  id: string | null;
  name: string;
  /** "5 akun" */
  note: string;
  /** Saldo di bulan yang tampil */
  value: number;
  assets: number;
  debts: number;
  /** Saldo akhir tiap bulan di grafik; kosong = belum termuat atau tidak tersedia */
  values: number[];
  onTransactions: boolean;
}
