<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';

// Navigasi periode sederhana "‹ Desember 2026 ›" untuk halaman rincian (tanpa
// lembar pemilih; untuk itu ada MonthNav). `unit` dipakai di label tombol.
withDefaults(
  defineProps<{ label: string; unit?: string; canPrev?: boolean; canNext?: boolean }>(),
  { unit: 'Bulan', canPrev: true, canNext: true },
);
const emit = defineEmits<{ prev: []; next: [] }>();
</script>

<template>
  <div class="flex items-center" role="group" :aria-label="unit">
    <button
      type="button"
      :disabled="!canPrev"
      :aria-label="`${unit} sebelumnya`"
      class="step grid size-11 shrink-0 place-items-center rounded-xl active:scale-90 active:bg-fill-press disabled:opacity-30"
      @click="emit('prev')"
    >
      <ChevronLeft class="size-5" stroke-width="2.2" aria-hidden="true" />
    </button>
    <b class="truncate px-1 text-bar font-bold tracking-[-0.01em] md:text-lg" aria-live="polite">{{
      label
    }}</b>
    <button
      type="button"
      :disabled="!canNext"
      :aria-label="`${unit} berikutnya`"
      class="step grid size-11 shrink-0 place-items-center rounded-xl active:scale-90 active:bg-fill-press disabled:opacity-30"
      @click="emit('next')"
    >
      <ChevronRight class="size-5" stroke-width="2.2" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.step {
  transition: transform 120ms var(--ease-out);
}
</style>
