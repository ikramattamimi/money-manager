<script setup lang="ts">
import { TONE_FILL, type Tone } from './tone';

// Koin sewarna kategori (mata koin app di kanan bawah), cadangan CatMark untuk
// kategori tanpa ikon atau emoji. Mata mengikuti latar: di atas kotak lain,
// pemakai menetapkan --coin-eye. Ukurannya --mark, supaya bisa diubah kelas.
withDefaults(defineProps<{ tone?: Tone; size?: number }>(), { tone: 'neutral', size: 34 });
</script>

<template>
  <span
    :class="['relative inline-block size-[var(--mark)] shrink-0 rounded-full', TONE_FILL[tone]]"
    :style="{ '--mark': `${size}px` }"
    aria-hidden="true"
  >
    <i
      class="absolute left-[56%] top-[42%] size-[23%] rounded-full bg-[var(--coin-eye,var(--background))]"
    />
  </span>
</template>
