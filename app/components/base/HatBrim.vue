<script setup lang="ts">
import { HAT_CROWN, hatShape } from '@/lib/hat';

// Topi selebar layar dengan koin yang mengintip di bawahnya. Tugasnya satu:
// koin yang terlihat = sisa budget (`visible` 0–1; 1 = sebanyak di ikon app,
// atas koin tetap tertutup topi). Ditaruh absolut di dalam
// kepala layar; teksnya di elemen lain, jadi gambar ini disembunyikan dari
// pembaca layar. `cover` = area di atas pinggiran ditutup warna latar (kepala
// ringkas yang menempel saat daftar digulir).
const props = withDefaults(
  defineProps<{
    width: number;
    height: number;
    right: number;
    y: number;
    size: number;
    brim: number;
    visible: number;
    cover?: boolean;
  }>(),
  { cover: false },
);

const id = useId();
/** Di monitor lebar pinggiran diteruskan melewati kolom isi */
const OUT = 1200;
const s = computed(() => hatShape(props));
const line = computed(() => {
  const { lineY } = s.value;
  return `M${-OUT} ${lineY(-OUT)}L${props.width + OUT} ${lineY(props.width + OUT)}`;
});
const below = computed(() => `${line.value}V${props.height + OUT}H${-OUT}Z`);
const above = computed(() => `${line.value}V0H${-OUT}Z`);
</script>

<template>
  <svg
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    class="pointer-events-none absolute inset-x-0 top-0 overflow-hidden xl:overflow-visible"
    aria-hidden="true"
  >
    <clipPath :id="id"><path :d="below" /></clipPath>
    <path v-if="cover" :d="above" fill="var(--background)" />
    <g :clip-path="`url(#${id})`">
      <circle
        class="hat-coin"
        :style="{ transform: `translate(${s.shift.x}px, ${s.shift.y}px)` }"
        :cx="s.coin.x"
        :cy="s.coin.y"
        :r="s.coin.r"
        fill="var(--coin)"
      />
      <circle
        class="hat-coin"
        :style="{ transform: `translate(${s.eyeShift.x}px, ${s.eyeShift.y}px)` }"
        :cx="s.eye.x"
        :cy="s.eye.y"
        :r="s.eye.r"
        fill="var(--background)"
      />
    </g>
    <path :transform="s.crown" :d="HAT_CROWN" fill="var(--hat)" />
    <path :d="line" stroke="var(--hat)" :stroke-width="brim" fill="none" />
  </svg>
</template>

<style scoped>
.hat-coin {
  transition: transform 280ms var(--ease-out);
}
@media (prefers-reduced-motion: reduce) {
  .hat-coin {
    transition: none;
  }
}
</style>
