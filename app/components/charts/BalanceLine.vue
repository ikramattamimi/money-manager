<script setup lang="ts">
import { formatPlain, formatShort } from '@/lib/format';

// Garis saldo setahun selebar wadahnya, tidak digulir. Hanya titik tertinggi dan
// terendah yang ditulis angkanya. Ketuk atau seret = pilih bulan: selama jari
// menempel hanya `scrub` (angka di layar ikut, belum memuat data), bulannya baru
// dipasang lewat `pick` saat dilepas. Jari yang ternyata menggulir layar
// membatalkannya. Geserannya tidak diteruskan ke MonthSwipe pembungkusnya.
const props = withDefaults(
  defineProps<{
    name: string;
    values: readonly number[];
    labels: readonly string[];
    /** Indeks bulan yang tampil */
    active: number;
    height?: number;
  }>(),
  { height: 124 },
);
const emit = defineEmits<{ scrub: [index: number | null]; pick: [index: number] }>();

const FOOT = 22; // baris label bulan
const TOP = 24; // ruang angka di atas titik tertinggi
const PAD = 12;
const root = ref<HTMLElement>();
const width = useElementWidth(root, 354);
const last = computed(() => props.values.length - 1);
const bottom = computed(() => props.height - FOOT - 21);
const x = (k: number) => PAD + (k * (width.value - PAD * 2)) / Math.max(1, last.value);

const tween = useTweened(() => [...props.values]);
const range = useTweened(() => [Math.min(...props.values), Math.max(...props.values)]);
const y = (v: number) => {
  const [lo, hi] = range.value as [number, number];
  return bottom.value - ((v - lo) / (hi - lo || 1)) * (bottom.value - TOP);
};
const line = computed(() =>
  tween.value.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' '),
);
const marks = computed(() => {
  const v = props.values;
  const hi = v.indexOf(Math.max(...v));
  const lo = v.indexOf(Math.min(...v));
  if (hi === lo) return [];
  return [
    { k: hi, top: y(v[hi]!) - 21 },
    { k: lo, top: y(v[lo]!) + 5 },
  ].map((m) => ({
    ...m,
    text: formatShort(v[m.k]!, true),
    left: Math.min(width.value - 24, Math.max(24, x(m.k))),
  }));
});

const clamp = (k: number) => Math.min(last.value, Math.max(0, k));
function indexAt(e: PointerEvent) {
  const box = root.value!.getBoundingClientRect();
  return clamp(Math.round(((e.clientX - box.left - PAD) / (box.width - PAD * 2)) * last.value));
}
let held: number | null = null;
function down(e: PointerEvent) {
  if (held !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
  held = e.pointerId;
  root.value?.setPointerCapture(e.pointerId);
  emit('scrub', indexAt(e));
}
function move(e: PointerEvent) {
  if (e.pointerId === held && indexAt(e) !== props.active) emit('scrub', indexAt(e));
}
function up(e: PointerEvent) {
  if (e.pointerId !== held) return;
  held = null;
  if (e.type === 'pointerup') emit('pick', indexAt(e));
  emit('scrub', null);
}
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
function key(e: KeyboardEvent) {
  const step = STEP[e.key];
  if (!step) return;
  e.preventDefault();
  emit('pick', clamp(props.active + step));
}
</script>

<template>
  <div
    ref="root"
    role="slider"
    tabindex="0"
    :aria-label="`Bulan di grafik ${name}`"
    aria-valuemin="1"
    :aria-valuemax="values.length"
    :aria-valuenow="active + 1"
    :aria-valuetext="`${labels[active]}, ${formatPlain(values[active] ?? 0)}`"
    class="relative cursor-pointer touch-pan-y select-none rounded-[14px] outline-offset-4"
    :style="{ height: `${height}px` }"
    @pointerdown.stop="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
  >
    <svg :width="width" :height="height" class="absolute inset-0" aria-hidden="true">
      <line x1="0" :x2="width" :y1="height - FOOT" :y2="height - FOOT" stroke="var(--sep)" />
      <line
        :x1="x(active)"
        :x2="x(active)"
        :y1="TOP - 6"
        :y2="height - FOOT"
        stroke="var(--border-strong)"
      />
      <polyline
        :points="line"
        fill="none"
        stroke="var(--foreground)"
        stroke-width="2.5"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <circle
        :cx="x(active)"
        :cy="y(tween[active] ?? 0)"
        r="6"
        fill="var(--foreground)"
        stroke="var(--background)"
        stroke-width="2"
      />
    </svg>
    <span
      v-for="m in marks"
      :key="m.k"
      :class="[
        'pointer-events-none absolute -translate-x-1/2 text-2xs tabular-nums',
        m.k === active ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground',
      ]"
      :style="{ left: `${m.left}px`, top: `${m.top}px` }"
      aria-hidden="true"
      >{{ m.text }}</span
    >
    <span
      v-for="(label, k) in labels"
      :key="label"
      :class="[
        'pointer-events-none absolute bottom-0 -translate-x-1/2 text-2xs leading-[22px]',
        k === active ? 'font-bold text-foreground' : 'font-medium text-muted-foreground',
      ]"
      :style="{ left: `${x(k)}px` }"
      aria-hidden="true"
      >{{ label }}</span
    >
  </div>
</template>
