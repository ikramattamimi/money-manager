<script setup lang="ts">
import { TONE_FILL, type Tone } from './tone';

// Koin sewarna kategori (mata koin app di kanan bawah). Mata mengikuti latar:
// di atas kotak lain, pemakai menetapkan --coin-eye.
withDefaults(defineProps<{ tone?: Tone; size?: number }>(), { tone: 'neutral', size: 34 });
</script>

<template>
  <span
    :class="['relative inline-block shrink-0 rounded-full', TONE_FILL[tone]]"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
  >
    <i
      class="absolute left-[56%] top-[42%] size-[23%] rounded-full bg-[var(--coin-eye,var(--background))]"
    />
  </span>
</template>
