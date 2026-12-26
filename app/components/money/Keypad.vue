<script setup lang="ts">
import { Delete } from '@lucide/vue';
import type { CalcKey } from '@/features/transactions/calculator';

// Papan angka di panel bawah: 4 kolom, + − × ÷ di kanan. Tombol angka berlatar
// dan bulat penuh; tombol operasi tanpa latar. "=" setinggi dua baris berlatar
// tinta dan berganti jadi "Lanjut" kalau tidak ada operasi. Tekan: latar gelap
// + skala 0,96, 80ms. Tanpa animasi lain.
const props = defineProps<{
  hasOperator: boolean;
  /** `dock` tinggi baris mengikuti Dock (HP) · `fill` mengisi tinggi wadah (iPad, desktop) */
  size?: 'dock' | 'fill';
}>();
const emit = defineEmits<{ press: [key: CalcKey] }>();

const KEYS: {
  k: CalcKey;
  cls: 'num' | 'op' | 'eq';
  col: number;
  row: number;
  aria?: string;
}[] = [
  { k: 'C', cls: 'op', col: 1, row: 1, aria: 'Hapus semua' },
  { k: '÷', cls: 'op', col: 2, row: 1, aria: 'Bagi' },
  { k: '×', cls: 'op', col: 3, row: 1, aria: 'Kali' },
  { k: 'del', cls: 'op', col: 4, row: 1, aria: 'Hapus satu angka' },
  { k: '7', cls: 'num', col: 1, row: 2 },
  { k: '8', cls: 'num', col: 2, row: 2 },
  { k: '9', cls: 'num', col: 3, row: 2 },
  { k: '−', cls: 'op', col: 4, row: 2, aria: 'Kurang' },
  { k: '4', cls: 'num', col: 1, row: 3 },
  { k: '5', cls: 'num', col: 2, row: 3 },
  { k: '6', cls: 'num', col: 3, row: 3 },
  { k: '+', cls: 'op', col: 4, row: 3, aria: 'Tambah' },
  { k: '1', cls: 'num', col: 1, row: 4 },
  { k: '2', cls: 'num', col: 2, row: 4 },
  { k: '3', cls: 'num', col: 3, row: 4 },
  { k: '=', cls: 'eq', col: 4, row: 4 },
  { k: '00', cls: 'num', col: 1, row: 5 },
  { k: '0', cls: 'num', col: 2, row: 5 },
  { k: '000', cls: 'num', col: 3, row: 5 },
];
const CLS = {
  num: 'bg-[var(--kb-key)] text-[28px] font-bold active:bg-[var(--kb-key-press)]',
  op: 'text-[25px] font-medium active:bg-[var(--kb-key-press)]',
  eq: 'bg-foreground text-bar font-bold text-background',
} as const;
</script>

<template>
  <div
    :class="[
      'grid grid-cols-4',
      props.size === 'fill'
        ? 'h-full min-h-[252px] grid-rows-[repeat(5,minmax(0,1fr))] gap-2'
        : 'grid-rows-[repeat(5,var(--key-h,52px))] gap-[7px]',
    ]"
  >
    <button
      v-for="key in KEYS"
      :key="key.k"
      type="button"
      :aria-label="key.k === '=' ? (props.hasOperator ? 'Hitung' : 'Lanjut') : key.aria"
      :style="{ gridColumn: key.col, gridRow: key.k === '=' ? '4 / span 2' : key.row }"
      :class="[
        'kb-key grid place-items-center rounded-[30px] leading-none active:scale-[0.96]',
        CLS[key.cls],
      ]"
      @click="emit('press', key.k)"
    >
      <Delete v-if="key.k === 'del'" class="size-[25px]" stroke-width="2" aria-hidden="true" />
      <template v-else-if="key.k === '='">
        <span v-if="props.hasOperator" class="text-[28px]">=</span>
        <template v-else>Lanjut</template>
      </template>
      <template v-else>{{ key.k }}</template>
    </button>
  </div>
</template>

<style scoped>
.kb-key {
  -webkit-touch-callout: none;
  user-select: none;
  transition:
    transform 80ms ease-out,
    background-color 80ms ease;
}
</style>
