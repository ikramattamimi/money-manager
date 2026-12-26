<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import YearScroller from '@/components/charts/YearScroller.vue';
import { formatShort } from '@/lib/format';

// Tren aset bersih per tahun di halaman Akun: judul "Tren 2026", perubahan
// sepanjang tahun, tombol ganti tahun, lalu garis tinta polos dengan angka tiap
// bulan di atas titik. Bisa digeser dan diketuk (pindah ke bulan itu). Tahun
// berjalan hanya sampai bulan ini; tarik melewati ujung = pindah tahun. Bulan
// terpilih ditandai titiknya saja (lebih besar, penuh). Tanpa animasi masuk.
const props = defineProps<{
  year: number;
  canPrev: boolean;
  canNext: boolean;
  points: readonly { key: string; label: string; value: number }[];
  /** Kunci titik bulan terpilih */
  current?: string;
  /** Teks pengganti kalau data tidak tersedia */
  note?: string;
  loading?: boolean;
}>();
const emit = defineEmits<{ pick: [key: string]; year: [delta: 1 | -1] }>();

const COL = 60;
const H = 132;
const FOOT = 22; // baris label bulan
const PLOT_TOP = 30; // ruang angka di atas titik tertinggi
const PLOT_BOTTOM = H - FOOT - 14;
const W = computed(() => props.points.length * COL);

const coords = computed(() => {
  const values = props.points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return props.points.map((p, k) => ({
    ...p,
    x: k * COL + COL / 2,
    y: PLOT_BOTTOM - ((p.value - lo) / (hi - lo || 1)) * (PLOT_BOTTOM - PLOT_TOP),
    col: k * COL,
    selected: p.key === props.current,
  }));
});
const line = computed(() => coords.value.map((c) => `${c.x},${c.y}`).join(' '));
const active = computed(() => props.points.findIndex((p) => p.key === props.current));
const diff = computed(() =>
  props.points.length > 1 ? props.points.at(-1)!.value - props.points[0]!.value : 0,
);
const YEAR_BTN =
  'grid size-11 shrink-0 place-items-center rounded-xl active:bg-fill-press disabled:opacity-30';
const summary = computed(() =>
  props.points.map((p) => `${p.label} ${formatShort(p.value)}`).join(', '),
);
</script>

<template>
  <section class="px-[18px] pb-3">
    <div class="flex h-11 items-center">
      <h2 class="m-0 min-w-0 flex-1 truncate text-[19px] font-extrabold" aria-live="polite">
        Tren {{ year }}
      </h2>
      <span
        v-if="!note && points.length > 1"
        :class="[
          'mr-1 shrink-0 text-label font-semibold',
          diff > 0 ? 'text-inc' : 'text-muted-foreground',
        ]"
        >{{ diff > 0 ? '+' : '' }}{{ formatShort(diff) }}</span
      >
      <button
        type="button"
        :disabled="!canPrev"
        :aria-label="`Tahun ${year - 1}`"
        :class="YEAR_BTN"
        @click="emit('year', -1)"
      >
        <ChevronLeft class="size-5" stroke-width="2.2" aria-hidden="true" />
      </button>
      <button
        type="button"
        :disabled="!canNext"
        :aria-label="`Tahun ${year + 1}`"
        :class="[YEAR_BTN, '-mr-3']"
        @click="emit('year', 1)"
      >
        <ChevronRight class="size-5" stroke-width="2.2" aria-hidden="true" />
      </button>
    </div>
    <p v-if="note" class="m-0 py-3 text-label text-muted-foreground">{{ note }}</p>
    <YearScroller
      v-else
      class="-mx-[18px]"
      hide-year
      :year="year"
      :count="points.length"
      :active="active"
      :col="COL"
      :can-prev="canPrev"
      :can-next="canNext"
      @year="(d) => emit('year', d)"
    >
      <p v-if="!points.length" class="m-0 px-[18px] py-6 text-label text-muted-foreground">
        Belum ada data di {{ year }}.
      </p>
      <div
        v-else
        :class="['relative transition-opacity duration-200', loading && 'opacity-60']"
        :style="{ width: `${W}px`, height: `${H}px` }"
        role="group"
        :aria-label="`Aset bersih ${year}: ${summary}`"
      >
        <svg :width="W" :height="H" class="absolute inset-0" aria-hidden="true">
          <line x1="0" :x2="W" :y1="H - FOOT" :y2="H - FOOT" stroke="var(--sep)" stroke-width="1" />
          <polyline
            :points="line"
            fill="none"
            stroke="var(--foreground)"
            stroke-width="2.5"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
        </svg>
        <div class="absolute inset-0 flex">
          <button
            v-for="c in coords"
            :key="c.key"
            type="button"
            :aria-label="`${c.label} ${year}: ${formatShort(c.value)}`"
            :aria-pressed="c.selected"
            :class="[
              'relative shrink-0 rounded-[10px] transition-colors duration-150 active:bg-fill-press',
            ]"
            :style="{ width: `${COL}px` }"
            @click="emit('pick', c.key)"
          >
            <span
              :class="[
                'absolute inset-x-0 text-center text-2xs tabular-nums',
                c.selected ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground',
              ]"
              :style="{ top: `${c.y - 22}px` }"
              aria-hidden="true"
              >{{ formatShort(c.value, true) }}</span
            >
            <span
              :class="[
                'absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground transition-[width,height,background-color] duration-150',
                c.selected ? 'size-3 bg-foreground' : 'size-2 bg-background',
              ]"
              :style="{ top: `${c.y}px` }"
              aria-hidden="true"
            />
            <span
              :class="[
                'absolute inset-x-0 bottom-0 flex items-center justify-center text-2xs',
                c.selected ? 'font-bold text-foreground' : 'font-medium text-muted-foreground',
              ]"
              :style="{ height: `${FOOT}px` }"
              aria-hidden="true"
              >{{ c.label }}</span
            >
          </button>
        </div>
      </div>
    </YearScroller>
  </section>
</template>
