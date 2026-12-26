<script setup lang="ts">
import { IOS_TONE, TONE_TEXT, type Tone } from '@/components/data/tone';

// Donat kategori di dalam kaca pembesar: yang sedang diperiksa ditulis di
// tengah lensa, bawaannya kategori terbesar (`slices` sudah urut). Ketuk irisan
// = periksa kategori itu, sisanya memudar; ketuk lagi = kembali. Ukurannya
// mengikuti lebar yang diberi pemakai (kelas `w-…`). Daftar kategori di
// sampingnya adalah jalur yang bisa diakses keyboard.
const props = defineProps<{
  slices: { key: string; value: number; tone: Tone; name: string; display: string }[];
  label: string;
}>();

const R = 92;
const STROKE = 28;
const RING = R + 20;
/** Kotak gambar dari tepi bingkai sampai ujung gagang; pusat lensa di (0, 0) */
const FROM = -118;
const SIZE = 268;
const CENTER = `${(-FROM / SIZE) * 100}%`;
/** Gagang ke kanan bawah (45 derajat) */
const at = (r: number) => Math.round(r * Math.SQRT1_2 * 10) / 10;
const HANDLE = `M${at(RING)} ${at(RING)}L${at(R + 100)} ${at(R + 100)}`;

const C = 2 * Math.PI * R;
const GAP = 4;
const sum = computed(() => props.slices.reduce((s, x) => s + x.value, 0));
const arcs = computed(() => {
  if (!sum.value) return [];
  const single = props.slices.length === 1;
  let offset = 0;
  return props.slices.map((s) => {
    const share = (s.value / sum.value) * C;
    // Irisan tunggal: lingkaran penuh tanpa jeda; irisan kecil tetap terlihat
    const len = single ? C : Math.max(share - GAP, 1.5);
    const arc = {
      key: s.key,
      color: `var(--tone-${IOS_TONE[s.tone]})`,
      dash: `${len} ${C - len}`,
      offset: -(offset + (single ? 0 : GAP / 2)),
    };
    offset += share;
    return arc;
  });
});

const picked = ref<string | null>(null);
watch(
  () => props.slices.map((s) => s.key).join(),
  () => (picked.value = null),
);
const shown = computed(() => props.slices.find((s) => s.key === picked.value) ?? props.slices[0]);
const pct = computed(() =>
  shown.value && sum.value ? Math.round((shown.value.value / sum.value) * 100) : 0,
);
const toggle = (key: string) => (picked.value = picked.value === key ? null : key);
/** Nominal muat di dalam lubang donat (sekitar separuh lebar gambar) */
const amountSize = computed(
  () => `min(10.9cqw, ${Math.round(1040 / (shown.value?.display.length || 1)) / 10}cqw)`,
);
</script>

<template>
  <div class="lens relative">
    <svg
      class="block h-auto w-full"
      :viewBox="`${FROM} ${FROM} ${SIZE} ${SIZE}`"
      role="img"
      :aria-label="label"
      @click.self="picked = null"
    >
      <path :d="HANDLE" stroke="var(--hat)" stroke-width="26" stroke-linecap="round" />
      <circle
        :r="RING"
        fill="var(--background)"
        stroke="var(--hat)"
        stroke-width="9"
        @click="picked = null"
      />
      <g transform="rotate(-90)">
        <circle
          v-for="a in arcs"
          :key="a.key"
          :r="R"
          fill="none"
          :stroke="a.color"
          :stroke-width="STROKE"
          :stroke-dasharray="a.dash"
          :stroke-dashoffset="a.offset"
          :opacity="!picked || picked === a.key ? 1 : 0.3"
          class="arc cursor-pointer"
          pointer-events="stroke"
          aria-hidden="true"
          @click="toggle(a.key)"
        />
      </g>
    </svg>
    <div
      v-if="shown"
      class="pointer-events-none absolute flex w-[52%] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center leading-tight"
      :style="{ left: CENTER, top: CENTER }"
      aria-hidden="true"
    >
      <span class="max-w-full truncate text-[max(14px,4.6cqw)] text-muted-foreground">{{
        shown.name
      }}</span>
      <b
        class="font-extrabold leading-[1.1] tracking-[-0.025em]"
        :style="{ fontSize: amountSize }"
        >{{ shown.display }}</b
      >
      <b :class="['text-[max(14px,4.6cqw)] font-bold', TONE_TEXT[shown.tone]]">{{ pct }}%</b>
    </div>
  </div>
</template>

<style scoped>
.lens {
  container-type: inline-size;
}
.arc {
  transition: opacity 150ms ease-out;
}
@media (prefers-reduced-motion: reduce) {
  .arc {
    transition: none;
  }
}
</style>
