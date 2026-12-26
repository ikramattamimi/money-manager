<script setup lang="ts">
import { mondayOffset, weekdayOf, type Sums } from '@/features/transactions/grouping';
import { formatPlain } from '@/lib/format';
import { MONTHS_LONG, MONTHS_SHORT } from '@/lib/time';

// Kalender bulan: tanggal, masuk (hijau), dan keluar (tinta) per hari. Minggu
// merah, hari ini lingkaran tinta, hari yang belum datang abu. Ketuk tanggal =
// lembar hari itu (HP) atau panel di samping (layar lebar, `selected` berisi).
// HP: angka di tengah, tanpa garis tegak; dari 768px tanggal di kiri, angka di
// kanan. Ukuran angka mengikuti lebar kotaknya (cqw) supaya tidak terpotong.
// Periode bisa melewati dua bulan kalau buku tidak mulai tanggal 1; tanggal 1
// bulan berikutnya diberi nama bulan.
const props = defineProps<{
  days: string[];
  sums: Record<string, Sums>;
  today: string;
  selected?: string;
}>();
const emit = defineEmits<{ pick: [day: string] }>();

const HEADS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const offset = computed(() => (props.days[0] ? mondayOffset(props.days[0]) : 0));
/** Kotak kosong di akhir supaya garis minggu terakhir utuh */
const rest = computed(() => (7 - ((offset.value + props.days.length) % 7)) % 7);

/** Lebar huruf Gabarito tebal sekitar 0,52em per angka */
const fit = (text: string) => ({
  fontSize: `min(var(--cal-text), ${Math.floor(950 / (text.length * 0.52)) / 10}cqw)`,
});
const cells = computed(() =>
  props.days.map((key, i) => {
    const d = Number(key.slice(8));
    const month = Number(key.slice(5, 7)) - 1;
    const s = props.sums[key];
    const today = key === props.today;
    return {
      key,
      label: i > 0 && d === 1 ? `1 ${MONTHS_SHORT[month]}` : String(d),
      aria: [
        `${d} ${MONTHS_LONG[month]}`,
        s?.income && `masuk ${formatPlain(s.income)}`,
        s?.expense && `keluar ${formatPlain(s.expense)}`,
      ]
        .filter(Boolean)
        .join(', '),
      num: today
        ? 'bg-foreground text-background'
        : weekdayOf(key) === 0
          ? 'text-bad'
          : key > props.today
            ? 'text-muted-foreground'
            : '',
      today,
      inc: s?.income ? formatPlain(s.income) : '',
      exp: s?.expense ? formatPlain(s.expense) : '',
    };
  }),
);
</script>

<template>
  <div class="cal">
    <div class="grid h-7 grid-cols-7 items-center text-center text-meta font-semibold md:h-8">
      <span
        v-for="h in HEADS"
        :key="h"
        :class="h === 'Min' ? 'text-bad' : 'text-muted-foreground'"
        >{{ h }}</span
      >
    </div>
    <div class="grid grid-cols-7">
      <span v-for="n in offset" :key="`e${n}`" class="cal-cell" />
      <button
        v-for="c in cells"
        :key="c.key"
        type="button"
        :aria-label="c.aria"
        :aria-current="c.today ? 'date' : undefined"
        :aria-pressed="selected ? c.key === selected : undefined"
        :class="[
          'cal-cell flex flex-col items-center gap-px pt-[5px] font-semibold leading-[1.35] tracking-[-0.02em] active:bg-fill-press md:items-end md:gap-0.5 md:pl-2 md:pr-2.5 md:pt-1.5',
          c.key === selected && 'bg-fill',
        ]"
        @click="emit('pick', c.key)"
      >
        <span
          :class="[
            'grid h-[30px] min-w-[30px] place-items-center rounded-full px-1 text-bar font-bold tracking-normal md:self-start',
            c.num,
          ]"
          >{{ c.label }}</span
        >
        <span v-if="c.inc" class="text-inc" :style="fit(c.inc)">{{ c.inc }}</span>
        <span v-if="c.exp" :style="fit(c.exp)">{{ c.exp }}</span>
      </button>
      <span v-for="n in rest" :key="`r${n}`" class="cal-cell" />
    </div>
  </div>
</template>

<style scoped>
.cal {
  --cal-text: 12px;
}
.cal-cell {
  container-type: inline-size;
  height: 85px;
  border-top: 1px solid var(--sep);
  transition: background-color 120ms ease;
}
@media (min-width: 768px) {
  .cal {
    --cal-text: 15px;
  }
  .cal-cell {
    height: 80px;
  }
  .cal-cell:not(:nth-child(7n + 1)) {
    border-left: 1px solid var(--sep);
  }
}
@media (min-width: 1024px) {
  .cal-cell {
    height: 93px;
  }
}
</style>
