import {
  periodBounds,
  shiftPeriod,
  todayWib,
  type Period,
  type PeriodBounds,
} from '@/features/stats/period';
import type { Database } from '@/lib/database.types';
import { MONTHS_SHORT, periodOf, periodStartDate } from '@/lib/time';

export type BudgetPeriod = Database['public']['Enums']['budget_period'];

/**
 * Satu periode budget. `start` = kunci yang disimpan di `budgets.start_on`:
 * Senin (mingguan), tanggal 1 bulan namanya (bulanan), 1 Januari (tahunan).
 * Aturan yang sama ada di SQL (private.budget_key / budget_from).
 */
export interface BudgetSlot {
  period: BudgetPeriod;
  start: string;
}

export const BUDGET_PERIODS: readonly { value: BudgetPeriod; label: string }[] = [
  { value: 'weekly', label: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'yearly', label: 'Tahunan' },
];

/** Kata untuk teks UI: "Sisa (mingguan)", "Batas per minggu" */
export const BUDGET_WORDS: Record<BudgetPeriod, { unit: string; adj: string; Unit: string }> = {
  weekly: { unit: 'minggu', adj: 'mingguan', Unit: 'Minggu' },
  monthly: { unit: 'bulan', adj: 'bulanan', Unit: 'Bulan' },
  yearly: { unit: 'tahun', adj: 'tahunan', Unit: 'Tahun' },
};

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const utc = (s: string) => new Date(`${s}T00:00:00Z`).getTime();
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const monday = (date: string) =>
  ymd(utc(date) - ((new Date(utc(date)).getUTCDay() + 6) % 7) * DAY_MS);
const yearOf = (s: string) => Number(s.slice(0, 4));

/** Periode budget tempat sebuah tanggal WIB jatuh */
export function slotOn(period: BudgetPeriod, date: string, startDay = 1): BudgetSlot {
  if (period === 'weekly') return { period, start: monday(date) };
  const { year, month } = periodOf(date, startDay);
  return { period, start: period === 'yearly' ? `${year}-01-01` : `${year}-${pad(month)}-01` };
}

/** Jenis budget yang ditampilkan saat Statistik memakai rentang bebas (inklusif) */
export function rangeBudgetPeriod(_from: string, _to: string): BudgetPeriod {
  // Selalu bulanan, berapa pun panjang rentangnya
  return 'monthly';
}

/** Budget yang cocok dengan periode Statistik; rentang = periode di ujung akhirnya */
export function slotOfStats(p: Period, startDay = 1): BudgetSlot {
  switch (p.kind) {
    case 'week':
      return slotOn('weekly', p.anchor);
    case 'year':
      return { period: 'yearly', start: `${p.anchor.slice(0, 4)}-01-01` };
    case 'range': {
      const from = p.from ?? p.anchor;
      const to = p.to && p.to >= from ? p.to : from;
      return slotOn(rangeBudgetPeriod(from, to), to, startDay);
    }
    default:
      return slotOn('monthly', p.anchor, startDay);
  }
}

/** Kebalikan slotOfStats untuk minggu, bulan, dan tahun */
export function statsOfSlot(s: BudgetSlot, startDay = 1): Period {
  if (s.period === 'weekly') return { kind: 'week', anchor: s.start };
  if (s.period === 'yearly') return { kind: 'year', anchor: s.start };
  return {
    kind: 'month',
    anchor: periodStartDate(yearOf(s.start), Number(s.start.slice(5, 7)), startDay),
  };
}

export function slotBounds(s: BudgetSlot, startDay = 1): PeriodBounds {
  return periodBounds(statsOfSlot(s, startDay), startDay);
}

export function shiftSlot(s: BudgetSlot, delta: number, startDay = 1): BudgetSlot {
  return slotOfStats(shiftPeriod(statsOfSlot(s, startDay), delta, startDay), startDay);
}

/** Ganti jenis: tetap di hari ini kalau periode yang dilihat sedang berjalan */
export function convertSlot(
  s: BudgetSlot,
  period: BudgetPeriod,
  startDay = 1,
  today = todayWib(),
): BudgetSlot {
  const isCurrent = slotOn(s.period, today, startDay).start === s.start;
  // Tahun dimulai dari periode Januari, yang bisa mulai di Desember sebelumnya
  const first =
    s.period === 'weekly'
      ? s.start
      : periodStartDate(yearOf(s.start), Number(s.start.slice(5, 7)), startDay);
  return slotOn(period, isCurrent ? today : first, startDay);
}

/** Judul: "21 Des – 27 Des 2026", "25 Nov – 24 Des" / "Desember 2026", "2026" */
export function slotLabel(s: BudgetSlot, startDay = 1): string {
  const b = slotBounds(s, startDay);
  return b.range ?? b.label;
}

/** Nama pendek untuk petunjuk geser dan kolom grafik: "21 Des", "Des", "2026" */
export function slotShort(s: BudgetSlot): string {
  const month = MONTHS_SHORT[Number(s.start.slice(5, 7)) - 1]!;
  if (s.period === 'yearly') return s.start.slice(0, 4);
  return s.period === 'weekly' ? `${Number(s.start.slice(8))} ${month}` : month;
}

/** Kemajuan periode (0–100) sampai akhir hari `today`; null = tidak sedang berjalan */
export function slotProgress(s: BudgetSlot, startDay = 1, today = todayWib()): number | null {
  const { from, to } = slotBounds(s, startDay);
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  const at = new Date(`${today}T00:00:00+07:00`).getTime();
  if (at < start || at >= end) return null;
  return ((at + DAY_MS - start) / (end - start)) * 100;
}

const YEARS_SHOWN = 6;

/**
 * Kolom grafik rincian: semua minggu atau bulan di `year` (tahun berjalan
 * sampai periode ini), atau 6 tahun terakhir untuk budget tahunan. Minggu
 * milik tahun hari Seninnya.
 */
export function chartRange(current: BudgetSlot, year: number): { start: string; count: number } {
  const thisYear = yearOf(current.start);
  if (current.period === 'yearly')
    return { start: `${thisYear - YEARS_SHOWN + 1}-01-01`, count: YEARS_SHOWN };
  if (current.period === 'monthly')
    return {
      start: `${year}-01-01`,
      count: year === thisYear ? Number(current.start.slice(5, 7)) : 12,
    };
  // Senin pertama di tahun itu: 1–7 Januari
  const start = monday(`${year}-01-07`);
  const last = year === thisYear ? current.start : monday(`${year}-12-31`);
  return { start, count: Math.round((utc(last) - utc(start)) / (7 * DAY_MS)) + 1 };
}

/** Query URL halaman budget: ?period=weekly&start=2026-12-21 */
export const slotQuery = (s: BudgetSlot) => `period=${s.period}&start=${s.start}`;

export function parseSlot(query: Record<string, unknown>): BudgetSlot | null {
  const period = BUDGET_PERIODS.find((p) => p.value === query.period)?.value;
  const start = String(query.start ?? '');
  if (!period || !/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  // Tanggal mustahil (2026-02-31) ditolak; sisanya dibulatkan ke awal periode
  if (Number.isNaN(utc(start)) || ymd(utc(start)) !== start) return null;
  return slotOn(period, start);
}
