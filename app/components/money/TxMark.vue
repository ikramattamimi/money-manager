<script setup lang="ts">
import CatMark from '@/components/data/CatMark.vue';
import type { Tone } from '@/components/data/tone';

// Tanda di depan baris transaksi: emoji, ikon, atau koin kategorinya (CatMark),
// atau benang merah di antara dua paku untuk transfer (dua akun yang terhubung).
withDefaults(defineProps<{ tone?: Tone; icon?: string; emoji?: string; transfer?: boolean }>(), {
  tone: 'neutral',
  icon: '',
  emoji: '',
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
    <CatMark v-else :tone="tone" :icon="icon" :emoji="emoji" class="@3xl:[--mark:30px]!" />
  </span>
</template>
