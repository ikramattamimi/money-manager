<script setup lang="ts">
import { ChevronDown, ChevronLeft, ChevronRight } from '@lucide/vue';
import BalanceLine from '@/components/charts/BalanceLine.vue';
import type { TotalRow } from '@/features/accounts/totals';
import { formatPlain, formatShort } from '@/lib/format';

// Bagian atas layar Akun: semua total sekaligus, satu baris per total dengan
// saldo, perubahan sejak bulan pertama di grafik, dan garis kecil. Satu baris
// selalu terbuka (`openId`; null = "Semua akun") dan menampilkan grafiknya; daftar
// akun di bawah mengikuti baris itu. Ketuk baris yang terbuka = kembali ke semua.
const props = defineProps<{
  rows: readonly TotalRow[];
  openId: string | null;
  /** "per akhir Desember" */
  period: string;
  /** Bulan yang tampil bukan bulan berjalan */
  past: boolean;
  /** Label bulan di grafik dan indeks bulan yang tampil */
  labels: readonly string[];
  active: number;
  /** "2026" atau "2025–26" */
  range: string;
  canPrev: boolean;
  canNext: boolean;
  loading?: boolean;
  /** Pengganti grafik kalau datanya tidak tersedia */
  note?: string;
  canEdit?: boolean;
}>();
const emit = defineEmits<{
  open: [id: string | null];
  edit: [id: string];
  month: [];
  today: [];
  scrub: [index: number | null];
  pick: [index: number];
  year: [delta: 1 | -1];
}>();

const SW = 64;
const SH = 26;
function spark(values: readonly number[]) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const px = (k: number) => 4 + (k * (SW - 8)) / Math.max(1, values.length - 1);
  const py = (v: number) => SH - 4 - ((v - lo) / (hi - lo || 1)) * (SH - 8);
  return {
    path: values.map((v, k) => `${px(k).toFixed(1)},${py(v).toFixed(1)}`).join(' '),
    x: px(props.active),
    y: py(values[props.active] ?? lo),
  };
}
const items = computed(() =>
  props.rows.map((t) => {
    const diff = t.values.length ? t.values[props.active]! - t.values[0]! : 0;
    const since = `sejak ${props.labels[0]}`;
    return {
      ...t,
      key: t.id ?? 'semua',
      open: t.id === props.openId,
      spark: t.values.length ? spark(t.values) : null,
      up: diff > 0,
      // Di bulan pertama tidak ada pembandingnya
      change:
        !t.values.length || !props.active
          ? ''
          : diff
            ? `${diff > 0 ? '+' : ''}${formatShort(diff)} ${since}`
            : `Tetap ${since}`,
    };
  }),
);
/** Lebar angka terpanjang (titik ≈ setengah angka), supaya garis kecilnya sejajar */
const valueWidth = computed(() =>
  Math.max(
    ...props.rows.map((t) =>
      [...formatPlain(t.value)].reduce((w, c) => w + (c === '.' ? 0.5 : 1), 0),
    ),
  ),
);
const only = computed(() => props.rows.length === 1);

function toggle(t: { id: string | null; open: boolean }, e: Event) {
  if (only.value) return;
  emit('open', t.open ? null : t.id);
  // Baris di atasnya menutup, jadi baris ini bergeser: pastikan grafiknya tetap terlihat
  const row = (e.currentTarget as HTMLElement).closest('section');
  const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  setTimeout(() => row?.scrollIntoView({ block: 'nearest', behavior }), 260);
}

const YEAR_BTN =
  'grid h-11 w-9 place-items-center rounded-xl active:bg-fill-press disabled:opacity-30 [&_svg]:size-[18px]';
const LINK =
  'relative text-label font-semibold text-foreground underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 active:opacity-60';
</script>

<template>
  <div class="@container">
    <div class="flex items-center justify-between gap-3 px-[18px]">
      <button
        type="button"
        aria-haspopup="dialog"
        class="flex h-11 min-w-0 items-center gap-1 text-body text-muted-foreground active:opacity-60 md:text-row"
        @click="emit('month')"
      >
        <span class="truncate">Total, {{ period }}</span>
        <ChevronDown class="size-3.5 shrink-0" stroke-width="2.6" aria-hidden="true" />
      </button>
      <button v-if="past" type="button" :class="[LINK, 'shrink-0']" @click="emit('today')">
        Bulan ini
      </button>
    </div>

    <section
      v-for="t in items"
      :key="t.key"
      class="scroll-mb-[calc(env(safe-area-inset-bottom,0px)+110px)] scroll-mt-[calc(env(safe-area-inset-top,0px)+60px)] border-t border-sep first-of-type:border-t-0"
    >
      <h2 class="m-0">
        <component
          :is="only ? 'div' : 'button'"
          :type="only ? undefined : 'button'"
          :aria-expanded="only ? undefined : t.open"
          :class="[
            'flex min-h-[62px] w-full items-center gap-3 px-[18px] py-2 text-left',
            !only && 'active:bg-fill-press',
          ]"
          @click="toggle(t, $event)"
        >
          <span class="flex min-w-0 flex-1 flex-col">
            <b class="truncate text-bar font-bold leading-snug">{{ t.name }}</b>
            <span class="truncate text-label font-medium leading-snug text-muted-foreground">{{
              t.note
            }}</span>
          </span>
          <!-- Kolom sempit (HP kecil, kolom kiri iPad): garisnya mengecil supaya nama total utuh -->
          <svg
            v-if="t.spark && !t.open"
            :viewBox="`0 0 ${SW} ${SH}`"
            :class="[
              'w-11 shrink-0 transition-opacity duration-150 @max-[330px]:hidden @min-[380px]:w-16',
              loading && 'opacity-0',
            ]"
            aria-hidden="true"
          >
            <polyline
              :points="t.spark.path"
              fill="none"
              stroke="var(--muted-foreground)"
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
              vector-effect="non-scaling-stroke"
            />
            <circle :cx="t.spark.x" :cy="t.spark.y" r="3.5" fill="var(--foreground)" />
          </svg>
          <span class="flex min-w-[108px] shrink-0 flex-col items-end @min-[380px]:min-w-[124px]">
            <b
              class="text-right text-[21px] font-extrabold leading-tight tracking-[-0.02em]"
              :style="{ minWidth: `${valueWidth}ch` }"
              >{{ formatPlain(t.value) }}</b
            >
            <span
              v-if="!note"
              :class="[
                'text-label font-semibold leading-snug',
                t.up ? 'text-inc' : 'text-muted-foreground',
              ]"
              >{{ t.change || '\u00A0' }}</span
            >
          </span>
        </component>
      </h2>

      <div :class="['fold', t.open && 'fold-open']">
        <div class="min-h-0 overflow-hidden" :inert="!t.open">
          <div class="px-[18px] pb-2">
            <p v-if="note" class="m-0 pb-1 text-label text-muted-foreground">{{ note }}</p>
            <div v-else class="h-[124px]">
              <BalanceLine
                v-if="t.values.length"
                :class="['transition-opacity duration-200', loading && 'opacity-60']"
                :name="t.name"
                :values="t.values"
                :labels="labels"
                :active="active"
                @scrub="(k) => emit('scrub', k)"
                @pick="(k) => emit('pick', k)"
              />
            </div>
            <div
              class="flex min-h-11 items-center justify-between gap-3 text-label text-muted-foreground"
            >
              <p
                class="m-0 flex flex-wrap gap-x-3.5 [&_b]:text-foreground [&>span]:whitespace-nowrap"
              >
                <span
                  >Aset <b>{{ formatPlain(t.assets) }}</b></span
                >
                <span v-if="t.debts"
                  >Liabilitas <b>{{ formatPlain(t.debts) }}</b></span
                >
              </p>
              <div v-if="!note" class="-mr-2 flex shrink-0 items-center font-semibold">
                <button
                  type="button"
                  :class="YEAR_BTN"
                  :disabled="!canPrev"
                  aria-label="12 bulan sebelumnya"
                  @click="emit('year', -1)"
                >
                  <ChevronLeft stroke-width="2.4" aria-hidden="true" />
                </button>
                <span class="tabular-nums" aria-live="polite">{{ range }}</span>
                <button
                  type="button"
                  :class="YEAR_BTN"
                  :disabled="!canNext"
                  aria-label="12 bulan berikutnya"
                  @click="emit('year', 1)"
                >
                  <ChevronRight stroke-width="2.4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div
              v-if="t.id && (canEdit || t.onTransactions)"
              class="flex items-center justify-between gap-3 pb-2 text-label text-muted-foreground"
            >
              <span>{{ t.onTransactions ? 'Tampil di Transaksi' : '' }}</span>
              <button v-if="canEdit" type="button" :class="LINK" @click="emit('edit', t.id)">
                Ubah total
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fold {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 240ms var(--ease-out),
    opacity 160ms ease-out;
}
.fold-open {
  grid-template-rows: 1fr;
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .fold {
    transition: opacity 160ms ease-out;
  }
}
</style>
