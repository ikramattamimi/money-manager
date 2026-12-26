import { useStatsPeriod } from '@/features/stats/useStats';
import { todayWib } from '@/features/stats/period';
import {
  convertSlot,
  parseSlot,
  shiftSlot,
  slotLabel,
  slotOfStats,
  slotOn,
  slotQuery,
  statsOfSlot,
  type BudgetPeriod,
  type BudgetSlot,
} from './period';

/**
 * Periode yang dilihat di halaman Budget: periode terpilih bersama Statistik
 * (jenis bulan bersama Transaksi juga), jadi semua layar menampilkan periode
 * yang sama. `?period=…&start=…` di URL menang saat halaman dibuka.
 */
export function useBudgetSlot() {
  const { period, monthStartDay } = useStatsPeriod();
  const selected = useSelectedMonth();
  const slot = computed<BudgetSlot>({
    get: () => slotOfStats(period.value, monthStartDay.value),
    set: (s) => (period.value = statsOfSlot(s, monthStartDay.value)),
  });

  const fromQuery = parseSlot(useRoute().query);
  if (fromQuery && slotQuery(fromQuery) !== slotQuery(slot.value)) slot.value = fromQuery;

  const current = computed(() => slotOn(slot.value.period, todayWib(), monthStartDay.value));
  /** Minggu dan tahun boleh maju satu periode; bulan mengikuti batas bulan terpilih */
  const canNext = computed(() =>
    slot.value.period === 'monthly'
      ? selected.canNext.value
      : slot.value.start <= current.value.start,
  );
  const shift = (delta: number) => {
    if (delta > 0 && !canNext.value) return;
    slot.value = shiftSlot(slot.value, delta, monthStartDay.value);
  };
  const setKind = (kind: BudgetPeriod) =>
    (slot.value = convertSlot(slot.value, kind, monthStartDay.value));

  return {
    slot,
    current,
    canNext,
    shift,
    setKind,
    monthStartDay,
    label: computed(() => slotLabel(slot.value, monthStartDay.value)),
    /** Query untuk tautan antar halaman budget */
    key: computed(() => slotQuery(slot.value)),
  };
}
