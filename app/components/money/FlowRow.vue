<script setup lang="ts">
import { formatPlain } from '@/lib/format';

// Baris rentang waktu (minggu, bulan, hari, tahun): nama besar di kiri, masuk
// dan keluar di kanan, totalnya di bawah kalau ada pemasukan. `on` = sedang
// dipilih (isian; `round` = bersudut bulat di kolom kiri layar lebar).
withDefaults(
  defineProps<{
    title: string;
    sub?: string;
    income: number;
    expense: number;
    on?: boolean;
    round?: boolean;
    /** Judul 17px untuk daftar rincian */
    small?: boolean;
    sunday?: boolean;
  }>(),
  { sub: '', on: false, round: false, small: false, sunday: false },
);
</script>

<template>
  <button
    type="button"
    :class="[
      'flow flex w-full items-center justify-between gap-3 px-[18px] py-1.5 text-left active:bg-fill-press',
      on && 'bg-fill',
      on && round && 'is-round',
    ]"
  >
    <span class="min-w-0">
      <b
        :class="[
          'block truncate leading-snug',
          small ? 'text-bar font-semibold' : 'text-[19px] font-extrabold',
          sunday && 'text-bad',
        ]"
        >{{ title }}</b
      >
      <small v-if="sub" class="block text-label leading-snug text-muted-foreground">{{
        sub
      }}</small>
    </span>
    <span class="flex shrink-0 flex-col items-end">
      <span
        class="flex flex-wrap justify-end gap-x-3 text-lg font-bold leading-snug tracking-[-0.01em]"
      >
        <span v-if="income" class="text-inc">+{{ formatPlain(income) }}</span>
        <span v-if="expense || !income" :class="!expense && 'text-muted-foreground'">{{
          formatPlain(expense)
        }}</span>
      </span>
      <small v-if="income" class="text-label leading-snug text-muted-foreground"
        >total {{ formatPlain(income - expense) }}</small
      >
    </span>
  </button>
</template>

<style scoped>
.flow {
  border-top: 1px solid transparent;
  transition: background-color 120ms ease;
}
.flow + .flow {
  border-top-color: var(--sep);
}
.is-round {
  border-radius: 18px;
}
.flow.is-round,
.is-round + .flow {
  border-top-color: transparent;
}
</style>
