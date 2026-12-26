<script setup lang="ts">
import type { BudgetAmounts } from '@/features/budgets/pace';
import { lineState, reachedText, type SlotTimeline } from '@/features/budgets/timeline';

// Garis satu periode budget dengan penanda bukti bernomor: angkanya tanggal
// yang sudah dicapai uangnya. Penanda kuning di kiri hari ini = hemat, merah di
// kanan hari ini = boros. Garis kecil di bawah = hari ini. `labels` = tulisan
// ujung periode dan "Hari ini" di bawah garis.
const props = withDefaults(
  defineProps<{
    amounts: BudgetAmounts;
    time: SlotTimeline;
    /** Lebar penanda, px */
    marker?: number;
    /** Tebal garis, px */
    bar?: number;
    labels?: boolean;
    /** false = hari ini digambar pemakai (tabel dengan satu garis untuk semua baris) */
    tick?: boolean;
  }>(),
  { marker: 30, bar: 5, labels: false, tick: true },
);

const TAIL = 7;
const s = computed(() => lineState(props.amounts, props.time));
const height = computed(() => Math.ceil(props.marker * 0.78) + props.bar + TAIL);
const pct = (n: number) => `${Math.round(n * 1e4) / 100}%`;
const near = computed(() => Math.min(s.value.reached, s.value.today));

const aria = computed(() => {
  const { time, amounts } = props;
  const used = reachedText(amounts, time);
  return time.running ? `${used}, hari ini ${time.date(time.today)}` : used;
});

/** "Hari ini" tidak keluar dari tepi, dan menutup tulisan ujung yang terlalu dekat */
const tag = computed(() => {
  const x = s.value.today;
  if (x < 0.13) return { left: '0', transform: 'none' };
  if (x > 0.87) return { right: '0', transform: 'none' };
  return { left: pct(x), transform: 'translateX(-50%)' };
});
</script>

<template>
  <div>
    <div class="relative" :style="{ height: `${height}px` }" role="img" :aria-label="aria">
      <span
        class="absolute inset-x-0 rounded-full bg-track"
        :style="{ bottom: `${TAIL}px`, height: `${bar}px` }"
      >
        <i
          v-if="s.over"
          class="absolute inset-y-0 rounded-full bg-coin"
          :style="{ left: pct(near), right: pct(1 - s.reached) }"
        />
        <i
          class="line-ink absolute inset-y-0 left-0 rounded-full bg-foreground"
          :style="{ width: pct(near) }"
        />
      </span>
      <i
        v-if="tick && time.running"
        class="absolute bottom-0 w-0.5 -translate-x-1/2 bg-foreground"
        :style="{ left: pct(s.today), height: `${TAIL - 1}px` }"
      />
      <svg
        v-if="s.mark"
        class="line-marker absolute"
        :width="marker"
        :height="marker * 0.78"
        viewBox="0 0 100 78"
        :style="{
          bottom: `${TAIL + bar - 1}px`,
          left: `clamp(0px, calc(${pct(s.reached)} - ${marker / 2}px), calc(100% - ${marker}px))`,
        }"
      >
        <path
          d="M0 78L12 7.8Q13.5 0 23 0H77Q86.5 0 88 7.8L100 78Z"
          :fill="s.over ? 'var(--primary)' : 'var(--marker)'"
        />
        <text
          x="50"
          y="57"
          text-anchor="middle"
          :font-size="s.mark.length > 2 ? 41 : 50"
          font-weight="800"
          letter-spacing="-0.02em"
          :fill="s.over ? 'var(--primary-foreground)' : 'var(--marker-ink)'"
        >
          {{ s.mark }}
        </text>
      </svg>
    </div>
    <div v-if="labels" class="relative h-5 text-meta text-muted-foreground" aria-hidden="true">
      <span v-if="!time.running || s.today > 0.3" class="absolute left-0">{{ time.first }}</span>
      <b
        v-if="time.running"
        class="absolute whitespace-nowrap font-bold text-foreground"
        :style="tag"
        >{{ time.todayLabel }}</b
      >
      <span v-if="!time.running || s.today < 0.72" class="absolute right-0">{{ time.last }}</span>
    </div>
  </div>
</template>

<style scoped>
.line-ink,
.line-marker {
  transition:
    width 280ms var(--ease-out),
    left 280ms var(--ease-out);
}
@media (prefers-reduced-motion: reduce) {
  .line-ink,
  .line-marker {
    transition: none;
  }
}
</style>
