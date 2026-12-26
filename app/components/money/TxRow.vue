<script setup lang="ts">
import { Check } from '@lucide/vue';
import type { CategoryMark } from '@/features/categories/mark';
import { rowCategory } from '@/features/transactions/rowCategory';
import { splitMatch } from '@/lib/highlight';
import TxMark from './TxMark.vue';

// Baris transaksi: tanda kategori (transfer = benang merah), catatan, lalu
// "Induk › Sub, Akun" di bawahnya, nominal di kanan (masuk hijau dengan +,
// keluar tinta, transfer abu). Kalau sempit, keterangan lalu kategori yang
// terpotong dulu; nama akun tetap terbaca. Di daftar selebar 768px ke atas
// kategori dan akun jadi kolom sendiri. Ketuk = buka; tahan 450ms = mode pilih banyak
// (getar singkat, klik setelah tahan diabaikan). Tidak ada geser-hapus:
// geser horizontal milik daftar (pindah bulan).
const props = defineProps<{
  id: string;
  cat: string;
  sub: string;
  title: string;
  /** Keterangan: di belakang akun; di baris tabel di samping catatan */
  desc?: string;
  acct: string;
  amount: string;
  tone: 'inc' | 'exp' | 'trf';
  /** Emoji, ikon, dan warna kategori */
  mark?: CategoryMark;
  transfer?: boolean;
  /** Nominal asli dicoret kalau sebagian/seluruhnya diganti */
  was?: string;
  /** Saldo berjalan di bawah nominal (rincian akun) */
  balance?: string;
  /** Hasil pencarian: kata yang disorot, dan tanggal di kolom sendiri di layar lebar */
  find?: string;
  date?: string;
  selecting?: boolean;
  selected?: boolean;
  /** false = tahan lama tidak memulai mode pilih (mis. viewer) */
  selectable?: boolean;
}>();
const emit = defineEmits<{ open: []; longpress: [] }>();

const TONE = { inc: 'text-inc', exp: 'text-exp', trf: 'text-muted-foreground' } as const;

/** Kategori di baris kedua (HP); transfer sudah disebut di judul */
const place = computed(() =>
  props.transfer ? '' : rowCategory(props.title, props.cat, props.sub),
);
/** Kata yang dicari ada di keterangan: keterangan mendapat paling banyak separuh baris */
const descParts = computed(() => splitMatch(props.desc ?? '', props.find ?? ''));
const descHit = computed(() => descParts.value.some((p) => p.hit));
const category = computed(() => (props.sub ? `${props.cat} › ${props.sub}` : props.cat));

const row = ref<HTMLElement>();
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

/** Sorotan sekali jalan untuk transaksi baru / dipulihkan (WAAPI) */
function flash() {
  const el = row.value;
  if (!el) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  const color = getComputedStyle(el).getPropertyValue('--primary-soft').trim();
  el.animate([{ backgroundColor: color }, { backgroundColor: 'transparent' }], {
    duration: 1400,
    easing: 'ease-out',
  });
}
defineExpose({ flash });
</script>

<template>
  <button
    ref="row"
    type="button"
    :data-tx="id"
    :aria-pressed="selecting ? selected : undefined"
    class="tx-row flex min-h-[54px] w-full items-center gap-3 px-[18px] py-1.5 text-left active:bg-fill-press @3xl:grid @3xl:min-h-[52px] @3xl:px-9 xl:@3xl:min-h-[46px]"
    :class="
      date
        ? '@3xl:grid-cols-[34px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_110px_minmax(130px,auto)]'
        : '@3xl:grid-cols-[34px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(130px,auto)]'
    "
    @pointerdown="down"
    @pointermove="move"
    @pointerup="cancel"
    @pointerleave="cancel"
    @pointercancel="cancel"
    @contextmenu.prevent
    @click="click"
  >
    <span v-if="selecting" class="grid w-[34px] shrink-0 place-items-center" aria-hidden="true">
      <span
        :class="[
          'grid size-[26px] place-items-center rounded-full border-2',
          selected
            ? 'border-foreground bg-foreground text-background'
            : 'border-chevron text-transparent',
        ]"
      >
        <Check class="size-[14px]" stroke-width="3.4" />
      </span>
    </span>
    <TxMark v-else v-bind="mark" :transfer="transfer" />
    <span class="flex min-w-0 flex-1 flex-col">
      <span class="flex min-w-0 items-baseline gap-1.5">
        <b
          :class="[
            'max-w-full truncate text-bar font-semibold leading-snug',
            desc && '@3xl:shrink-0',
          ]"
          ><component
            :is="p.hit ? 'mark' : 'span'"
            v-for="(p, i) in splitMatch(title, find ?? '')"
            :key="i"
            >{{ p.text }}</component
          ></b
        >
        <span
          v-if="desc"
          class="hidden min-w-0 flex-1 truncate text-label text-muted-foreground @3xl:block"
          ><component :is="p.hit ? 'mark' : 'span'" v-for="(p, i) in descParts" :key="i">{{
            p.text
          }}</component></span
        >
      </span>
      <!-- Yang mengalah: keterangan, lalu kategori. Akun hanya terpotong kalau tidak muat
           sendirian. Tanpa shrink pada akun: susut 0,1px saja sudah memunculkan "…" -->
      <span class="flex min-w-0 text-label leading-snug text-muted-foreground @3xl:hidden">
        <span :class="['flex min-w-0', descHit ? 'shrink' : 'max-w-full shrink-0']">
          <span v-if="place" class="min-w-4 truncate">{{ place }}</span>
          <span
            v-if="acct"
            :class="['shrink-0 truncate', place ? 'max-w-[calc(100%-1rem)]' : 'max-w-full']"
            >{{ place ? `, ${acct}` : acct }}</span
          >
        </span>
        <span v-if="desc" :class="['truncate', descHit ? 'max-w-1/2 shrink-0' : 'min-w-0']"
          ><template v-if="place || acct">&nbsp;·&nbsp;</template
          ><component :is="p.hit ? 'mark' : 'span'" v-for="(p, i) in descParts" :key="i">{{
            p.text
          }}</component></span
        >
      </span>
    </span>
    <span class="hidden truncate text-body text-muted-foreground @3xl:block">{{ category }}</span>
    <span class="hidden truncate text-body text-muted-foreground @3xl:block">{{ acct }}</span>
    <span v-if="date" class="hidden truncate text-body text-muted-foreground @3xl:block">{{
      date
    }}</span>
    <span class="flex shrink-0 flex-col items-end whitespace-nowrap">
      <span :class="['text-[19px] font-bold leading-snug tracking-[-0.01em]', TONE[tone]]">{{
        amount
      }}</span>
      <s v-if="was" class="text-note text-muted-foreground">{{ was }}</s>
      <small v-if="balance" class="text-note text-muted-foreground">{{ balance }}</small>
    </span>
  </button>
</template>

<style scoped>
mark {
  margin: 0 -2px;
  padding: 0 2px;
  border-radius: 4px;
  background: var(--highlight);
  color: inherit;
}
.tx-row {
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  transition: background-color 120ms ease;
}
</style>
