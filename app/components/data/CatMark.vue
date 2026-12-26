<script setup lang="ts">
import { CATEGORY_ICONS } from '@/features/categories/icons';
import CatCoin from './CatCoin.vue';
import { TONE_FILL, type Tone } from './tone';

// Tanda kategori: emoji di lingkaran isian polos (warnanya sendiri tidak
// bertabrakan dengan warna kategori), ikon di koin sewarna kategori, atau koin
// polos kalau belum dipilih. Isinya dari categories.mark(id). Ikon selalu
// sewarna latar halaman, bukan --coin-eye, supaya kontrasnya >= 3:1. `ring` =
// emoji diberi cincin warna kategori, untuk daftar yang jadi legenda grafik.
const props = withDefaults(
  defineProps<{ tone?: Tone; icon?: string; emoji?: string; size?: number; ring?: boolean }>(),
  { tone: 'neutral', icon: '', emoji: '', size: 34, ring: false },
);
const glyph = computed(() => CATEGORY_ICONS[props.icon]);
</script>

<template>
  <span
    v-if="emoji"
    :class="[
      'relative grid size-[var(--mark)] shrink-0 place-items-center rounded-full text-[length:calc(var(--mark)*0.56)] leading-none',
      ring ? TONE_FILL[tone] : 'bg-fill',
    ]"
    :style="{ '--mark': `${size}px` }"
    aria-hidden="true"
  >
    <i v-if="ring" class="absolute inset-[2.5px] rounded-full bg-fill" />
    <span class="relative">{{ emoji }}</span>
  </span>
  <span
    v-else-if="glyph"
    :class="[
      'grid size-[var(--mark)] shrink-0 place-items-center rounded-full text-background',
      TONE_FILL[tone],
    ]"
    :style="{ '--mark': `${size}px` }"
    aria-hidden="true"
  >
    <component :is="glyph" class="size-[56%]" stroke-width="2.2" />
  </span>
  <CatCoin v-else :tone="tone" :size="size" />
</template>
