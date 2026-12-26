import { formatPlain } from '@/lib/format';
import { MONTHS_SHORT } from '@/lib/time';
import { todayWib } from '@/features/stats/period';
import { slotBounds, type BudgetSlot } from './period';
import {
  dailyLeft,
  dailyShare,
  paceDays,
  paceLabel,
  reachedDay,
  type BudgetAmounts,
  type BudgetTotal,
} from './pace';

/*
 * Garis satu periode budget: hari pertama sampai terakhir, posisi hari ini, dan
 * penanda di tanggal yang sudah dicapai uangnya. Fungsi murni untuk BudgetLine.
 */

export interface SlotTimeline {
  /** Jumlah hari di periode ini */
  days: number;
  /** Hari ke berapa sekarang (mulai 1); 0 = periodenya belum mulai, `days` = sudah selesai */
  today: number;
  /** Hari ini ada di dalam periode ini */
  running: boolean;
  /** Tulisan di kedua ujung garis: "1 Des" dan "31"; tahunan "Jan" dan "Des" */
  first: string;
  last: string;
  /** "Hari ini, 26" */
  todayLabel: string;
  /** Tulisan penanda untuk hari ke-n: tanggalnya, atau nama bulan untuk budget tahunan */
  mark: (n: number) => string;
  /** Tanggal hari ke-n untuk kalimat: "27 Des" */
  date: (n: number) => string;
}

const DAY_MS = 86_400_000;
const WIB_MS = 7 * 3_600_000;

export function slotTimeline(
  slot: BudgetSlot,
  startDay = 1,
  today: string = todayWib(),
): SlotTimeline {
  const bounds = slotBounds(slot, startDay);
  const start = new Date(bounds.from).getTime();
  const days = Math.round((new Date(bounds.to).getTime() - start) / DAY_MS);
  const now = Math.floor((new Date(`${today}T00:00:00+07:00`).getTime() - start) / DAY_MS) + 1;
  /** Tanggal WIB hari ke-n (dibatasi ke dalam periode) */
  const at = (n: number) =>
    new Date(start + WIB_MS + (Math.min(days, Math.max(1, n)) - 1) * DAY_MS);
  const month = (d: Date) => MONTHS_SHORT[d.getUTCMonth()]!;
  const date = (n: number) => `${at(n).getUTCDate()} ${month(at(n))}`;
  const yearly = slot.period === 'yearly';
  const mark = (n: number) => (yearly ? month(at(n)) : String(at(n).getUTCDate()));
  const sameMonth = at(1).getUTCMonth() === at(days).getUTCMonth();
  return {
    days,
    today: Math.min(days, Math.max(0, now)),
    running: now >= 1 && now <= days,
    first: yearly ? month(at(1)) : date(1),
    last: yearly ? month(at(days)) : sameMonth ? mark(days) : date(days),
    todayLabel: yearly ? 'Hari ini' : `Hari ini, ${mark(now)}`,
    mark,
    date,
  };
}

export interface LineState {
  /** Posisi 0–1 di garis */
  reached: number;
  today: number;
  /** Uangnya sudah melewati hari ini */
  over: boolean;
  /** Tulisan penanda; kosong = belum ada yang terpakai, penanda tidak digambar */
  mark: string;
}

/** Posisi penanda dan warna garis untuk satu budget */
export function lineState(amounts: BudgetAmounts, t: SlotTimeline): LineState {
  const n = reachedDay(amounts, t.days);
  return {
    reached: Math.min(1, n / t.days),
    today: t.today / t.days,
    // Periode yang belum mulai: belanja apa pun mendahului jatahnya
    over: n > t.today,
    mark: n > t.days ? `${t.mark(t.days)}+` : n ? t.mark(n) : '',
  };
}

/** "Jatah terpakai sampai 27 Des": isi garis dalam kalimat */
export function reachedText(amounts: BudgetAmounts, t: SlotTimeline): string {
  const n = reachedDay(amounts, t.days);
  if (!n) return 'Belum terpakai';
  return n > t.days
    ? 'Jatah habis, lewat dari akhir periode'
    : `Jatah terpakai sampai ${t.date(n)}`;
}

/** Kepala tab Budget: keterangan nominal, laju dalam hari, dan jatah hari-hari sisanya */
export function budgetSummary(
  total: BudgetTotal,
  t: SlotTimeline,
  name: { unit: string; label: string },
): { caption: string; headline: string; detail: string; bad: boolean } {
  const over = total.remaining < 0;
  const word = over ? 'Lewat' : 'Sisa';
  if (!t.running)
    return {
      caption: `${word} ${name.label}`,
      headline: `Budget ${formatPlain(total.limit)}`,
      detail: t.today
        ? `Terpakai ${formatPlain(total.spent)}`
        : `${formatPlain(dailyShare(total.limit, t.days))} per hari`,
      bad: false,
    };
  const pace = paceDays(total, t.today, t.days);
  const label = paceLabel(pace);
  return {
    caption: `${word} ${name.unit} ini`,
    headline: label.charAt(0).toUpperCase() + label.slice(1),
    detail: over
      ? `Terpakai ${formatPlain(total.spent)} dari ${formatPlain(total.limit)}`
      : t.today === t.days
        ? 'Hari ini hari terakhir'
        : `${formatPlain(dailyLeft(total.remaining, t.today, t.days))} per hari sampai ${t.date(t.days)}`,
    bad: (pace ?? 0) < 0,
  };
}
