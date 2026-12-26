<script setup lang="ts">
import type { Component } from 'vue';
import { ChevronRight } from '@lucide/vue';
import CheckDot from '@/components/data/CheckDot.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';

// Baris akun: ikon bulat, nama + keterangan, saldo tebal, chevron, tanpa garis
// antarbaris. `current` = akun yang rinciannya terbuka di sebelah (latar isian
// bersudut bulat). Ketuk = buka rincian; tahan 450ms = mode pilih banyak, sama
// seperti TxRow (getar singkat, klik setelah tahan diabaikan).
const props = defineProps<{
  icon: Component;
  name: string;
  subtitle?: string;
  balance: string;
  /** Nominal hijau (uang bertambah di daftar Selisih) */
  gain?: boolean;
  current?: boolean;
  selecting?: boolean;
  selected?: boolean;
  /** false = tahan lama tidak memulai mode pilih (mis. viewer) */
  selectable?: boolean;
}>();
const emit = defineEmits<{ open: []; longpress: [] }>();

let timer: ReturnType<typeof setTimeout> | undefined;
let start = { x: 0, y: 0 };
let fired = false;

function down(e: PointerEvent) {
  if (props.selecting || props.selectable === false) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  fired = false;
  start = { x: e.clientX, y: e.clientY };
  clearTimeout(timer);
  timer = setTimeout(() => {
    fired = true;
    navigator.vibrate?.(8);
    emit('longpress');
  }, 450);
}
function move(e: PointerEvent) {
  if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clearTimeout(timer);
}
function cancel() {
  clearTimeout(timer);
}
function click() {
  if (fired) {
    fired = false;
    return;
  }
  emit('open');
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button
    type="button"
    :aria-pressed="selecting ? selected : undefined"
    :aria-current="current && !selecting ? 'true' : undefined"
    :class="[
      'acc-row flex min-h-[54px] w-full items-center gap-3 py-1.5 pl-[18px] text-left active:bg-fill-press md:min-h-[58px] md:rounded-[18px] lg:min-h-[50px] xl:min-h-[52px]',
      selecting ? 'pr-[18px]' : 'pr-3',
      current && !selecting && 'bg-fill',
    ]"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="cancel"
    @pointerleave="cancel"
    @pointercancel="cancel"
    @contextmenu.prevent
    @click="click"
  >
    <!-- Mode pilih: centang menggantikan ikon di lebar yang sama, jadi nama tidak bergeser -->
    <span v-if="selecting" class="grid w-[38px] shrink-0 place-items-center" aria-hidden="true">
      <CheckDot :on="selected" />
    </span>
    <ToneIcon v-else :icon="icon" />
    <span class="flex min-w-0 flex-1 flex-col">
      <b class="truncate text-bar font-semibold leading-snug">{{ name }}</b>
      <span v-if="subtitle" class="truncate text-label leading-snug text-muted-foreground">{{
        subtitle
      }}</span>
    </span>
    <span
      :class="[
        'shrink-0 whitespace-nowrap text-lg font-bold tracking-[-0.01em]',
        gain && 'text-inc',
      ]"
      >{{ balance }}</span
    >
    <ChevronRight
      v-if="!selecting"
      class="size-[18px] shrink-0 text-muted-foreground"
      stroke-width="2.4"
      aria-hidden="true"
    />
  </button>
</template>

<style scoped>
.acc-row {
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  transition: background-color 120ms ease;
}
</style>
