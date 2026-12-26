<script setup lang="ts">
import { TONE_FILL, type Tone } from '@/components/data/tone';

// Tanda di depan baris transaksi: koin sewarna kategorinya, atau benang merah
// di antara dua paku untuk transfer (dua akun yang terhubung).
withDefaults(defineProps<{ tone?: Tone; transfer?: boolean }>(), {
  tone: 'neutral',
  transfer: false,
});
</script>

<template>
  <span class="grid w-[34px] shrink-0 place-items-center @3xl:w-8" aria-hidden="true">
    <svg v-if="transfer" width="34" height="20" viewBox="0 0 34 20">
      <path d="M4.5 5Q17 22.5 29.5 5" fill="none" stroke="var(--coin)" stroke-width="2" />
      <circle cx="4.5" cy="5" r="4.5" fill="var(--coin)" />
      <circle cx="29.5" cy="5" r="4.5" fill="var(--coin)" />
    </svg>
    <span v-else :class="['relative size-[34px] rounded-full @3xl:size-[30px]', TONE_FILL[tone]]">
      <i class="absolute left-[56%] top-[42%] size-[23%] rounded-full bg-background" />
    </span>
  </span>
</template>
