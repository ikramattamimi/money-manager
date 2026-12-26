<script setup lang="ts">
import { formatPlain } from '@/lib/format';

// Garis setahun untuk rincian kategori: 12 bulan selebar layar, garis sewarna
// kategorinya, titik di bulan terpilih. Ketuk bulan = pindah ke bulan itu;
// nominalnya ditulis besar di kepala halaman. Bulan yang belum datang hanya
// inisialnya. Garis meluncur saat data berganti (useTweened).
// Tabel tersembunyi berisi nilai untuk pembaca layar.
const props = defineProps<{
  year: number;
  /** Januari sampai bulan terakhir yang ada datanya */
  points: { key: string; label: string; value: number; current?: boolean }[];
  /** Warna garis (nilai CSS, mis. var(--tone-blue)) */
  color: string;
  label: string;
  loading?: boolean;
}>();
const emit = defineEmits<{ pick: [key: string] }>();

const MONTHS = [...'JFMAMJJASOND'];
const PAD = 12;
const TOP = 13;
const { md } = useBreakpoint();
const root = ref<HTMLElement>();
const width = useElementWidth(root, 354);
const plot = computed(() => (md.value ? 170 : 112));

const tween = useTweened(() => props.points.map((p) => p.value));
const max = computed(() => Math.max(1, ...tween.value));
const step = computed(() => (width.value - PAD * 2) / (MONTHS.length - 1));
const x = (i: number) => Math.round((PAD + i * step.value) * 10) / 10;
const y = (v: number) => Math.round((TOP + (1 - v / max.value) * plot.value) * 10) / 10;
const line = computed(() =>
  props.points.map((_, i) => `${x(i)},${y(tween.value[i] ?? 0)}`).join(' '),
);
const active = computed(() => props.points.findIndex((p) => p.current));
</script>

<template>
  <div
    ref="root"
    :class="['transition-opacity duration-200', loading && 'opacity-60']"
    role="group"
    :aria-label="label"
  >
    <div class="relative" :style="{ height: `${TOP + plot + 34}px` }">
      <svg :width="width" :height="TOP + plot + 8" class="absolute left-0 top-0" aria-hidden="true">
        <path
          v-for="g in [0, 0.5, 1]"
          :key="g"
          :d="`M0 ${TOP + plot * g}H${width}`"
          stroke="var(--sep)"
        />
        <polyline
          v-if="points.length > 1"
          :points="line"
          fill="none"
          :stroke="color"
          stroke-width="3.5"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <circle
          v-if="active >= 0"
          class="dot"
          r="9"
          :fill="color"
          stroke="var(--background)"
          stroke-width="3"
          :style="{ transform: `translate(${x(active)}px, ${y(tween[active] ?? 0)}px)` }"
        />
      </svg>
      <button
        v-for="(m, i) in MONTHS"
        :key="i"
        type="button"
        :disabled="!points[i]"
        :aria-label="
          points[i] ? `${points[i]!.label} ${year}: ${formatPlain(points[i]!.value)}` : undefined
        "
        :aria-hidden="!points[i] || undefined"
        :aria-pressed="points[i] ? i === active : undefined"
        :class="[
          'absolute bottom-0 top-0 flex items-end justify-center rounded-xl pb-1 text-meta active:bg-fill-press md:text-label',
          i === active ? 'font-extrabold text-foreground' : 'text-muted-foreground',
          !points[i] && 'opacity-60',
        ]"
        :style="{ left: `${x(i) - step / 2}px`, width: `${step}px` }"
        @click="points[i] && emit('pick', points[i]!.key)"
      >
        <span class="relative">{{ m }}</span>
      </button>
    </div>
    <table class="sr-only">
      <caption>
        {{
          label
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">Bulan</th>
          <th scope="col">Nominal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="p in points" :key="p.key">
          <th scope="row">{{ p.label }}</th>
          <td>Rp {{ formatPlain(p.value) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.dot {
  transition: transform 300ms var(--ease-drawer);
}
@media (prefers-reduced-motion: reduce) {
  .dot {
    transition: none;
  }
}
</style>
