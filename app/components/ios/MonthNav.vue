<script setup lang="ts">
import { ChevronDown, ChevronLeft, ChevronRight } from '@lucide/vue';

// Navigasi bulan di bar atas (mockup .mnav): ‹ Okt 2026 › dengan judul yang
// bisa diketuk untuk membuka pemilih bulan. `hint` = rentang periode kecil
// kalau buku tidak mulai tanggal 1 ("25 Sep – 24 Okt").
withDefaults(
  defineProps<{
    label: string;
    longLabel?: string;
    hint?: string;
    canNext?: boolean;
    /** Kata untuk label pembaca layar tombol ‹ › ("Bulan", "Periode") */
    unit?: string;
    /** Judul 19px (22px di iPad dan desktop), untuk kepala Transaksi */
    large?: boolean;
  }>(),
  { longLabel: undefined, hint: '', canNext: true, unit: 'Bulan', large: false },
);
const emit = defineEmits<{ prev: []; next: []; pick: [] }>();
</script>

<template>
  <div class="flex flex-1 items-center justify-center gap-0.5" role="group" :aria-label="unit">
    <button
      type="button"
      :aria-label="`${unit} sebelumnya`"
      class="month-btn grid size-11 shrink-0 place-items-center rounded-xl active:scale-90 active:bg-fill-press"
      @click="emit('prev')"
    >
      <ChevronLeft class="size-5" stroke-width="2.2" aria-hidden="true" />
    </button>
    <button
      type="button"
      :aria-label="`Pilih ${unit.toLowerCase()}, ${longLabel ?? label}`"
      :class="[
        'flex max-w-[190px] flex-col items-center rounded-xl px-1.5 py-1 active:bg-fill-press',
        large ? 'min-w-0' : 'min-w-[104px]',
      ]"
      @click="emit('pick')"
    >
      <span
        :class="[
          'flex max-w-full items-center gap-1.5 tracking-[-0.01em]',
          large
            ? 'text-[19px] font-bold leading-snug max-[376px]:text-bar md:text-[22px] md:font-extrabold'
            : 'text-bar font-bold',
        ]"
        aria-live="polite"
      >
        <span class="truncate">{{ label }}</span>
        <ChevronDown
          class="size-3.5 shrink-0 text-muted-foreground"
          stroke-width="3"
          aria-hidden="true"
        />
      </span>
      <small v-if="hint" class="-mt-0.5 text-2xs leading-tight text-muted-foreground">{{
        hint
      }}</small>
    </button>
    <button
      type="button"
      :aria-label="`${unit} berikutnya`"
      :disabled="!canNext"
      class="month-btn grid size-11 shrink-0 place-items-center rounded-xl active:scale-90 active:bg-fill-press disabled:opacity-30"
      @click="emit('next')"
    >
      <ChevronRight class="size-5" stroke-width="2.2" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.month-btn {
  transition: transform 120ms var(--ease-out);
}
</style>
