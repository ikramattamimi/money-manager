<script setup lang="ts">
import { formatPlain } from '@/lib/format';

// Baris rentang waktu (minggu, bulan, hari, tahun): nama besar di kiri, masuk
// dan keluar di kanan, totalnya di bawah kalau ada pemasukan. `on` = sedang
// dipilih (isian; `round` = bersudut bulat di kolom kiri layar lebar).
// `balance` = saldo akhir untuk rincian satu akun: ditulis kecil di samping
// totalnya, dan nominal yang tidak muat sebaris turun ke bawah.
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
    balance?: number;
  }>(),
  { sub: '', on: false, round: false, small: false, sunday: false, balance: undefined },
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
    <span :class="balance === undefined ? 'min-w-0' : 'shrink-0'">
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
    <span :class="['flex flex-col items-end', balance === undefined ? 'shrink-0' : 'min-w-0']">
      <span
        class="flex flex-wrap justify-end gap-x-3 text-lg font-bold leading-snug tracking-[-0.01em]"
      >
        <span v-if="income" class="text-inc">+{{ formatPlain(income) }}</span>
        <span v-if="expense || !income" :class="!expense && 'text-muted-foreground'">{{
          formatPlain(expense)
        }}</span>
      </span>
      <small
        v-if="income || balance !== undefined"
        class="flex flex-wrap justify-end gap-x-2.5 text-label leading-snug text-muted-foreground"
      >
        <span v-if="income">total {{ formatPlain(income - expense) }}</span>
        <span v-if="balance !== undefined">saldo {{ formatPlain(balance) }}</span>
      </small>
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
