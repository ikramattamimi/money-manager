<script setup lang="ts" generic="T extends string">
import { Layers, ListFilter, Search, Sigma } from '@lucide/vue';
import HatBrim from '@/components/base/HatBrim.vue';
import IconButton from '@/components/ios/IconButton.vue';
import MonthNav from '@/components/ios/MonthNav.vue';
import SubTabs from '@/components/ios/SubTabs.vue';
import type { BudgetTotal } from '@/features/budgets/pace';
import { formatPlain } from '@/lib/format';

// Kepala tab Transaksi: bar bulan yang menempel, lalu sisa budget dengan topi
// selebar layar, lalu tiga jumlah bulan itu. Koin yang terlihat = sisa budget.
// Saat digulir, kepala besar lewat dan topi kecil menempel di bawah bar.
// HP: tab tampilan di baris kedua. iPad tegak: sama, isinya lebih besar.
// Dari 1024px tab tampilan pindah ke dalam bar.
const props = defineProps<{
  label: string;
  longLabel: string;
  hint?: string;
  canNext?: boolean;
  views: readonly { value: T; label: string }[];
  /** null = belum ada budget; undefined = masih dimuat */
  budget: BudgetTotal | null | undefined;
  /** "hemat 4 hari", hanya untuk bulan berjalan */
  pace?: string;
  income: number;
  expense: number;
  net: number;
  /** Nama cakupan terpilih; null = semua akun; undefined = tanpa tombol cakupan */
  scope?: string | null;
  filtered?: boolean;
  canEdit?: boolean;
  budgetPath: string;
}>();
const view = defineModel<T>('view', { required: true });
const emit = defineEmits<{ prev: []; next: []; pick: []; scope: [] }>();

const { md } = useBreakpoint();
const root = ref<HTMLElement>();
const bar = ref<HTMLElement>();
const mark = ref<HTMLElement>();
const width = ref(390);
const compact = ref(false);

/** Ukuran kepala besar dan ringkas: HP, lalu iPad dan desktop */
const BIG = computed(() =>
  md.value
    ? { height: 226, right: 148, y: 112, size: 120, brim: 13 }
    : { height: 152, right: 58, y: 62, size: 84, brim: 11 },
);
const SMALL = computed(() =>
  md.value
    ? { height: 110, right: 148, y: 40, size: 58, brim: 8 }
    : { height: 92, right: 52, y: 36, size: 46, brim: 7 },
);

let resize: ResizeObserver | undefined;
let seen: IntersectionObserver | undefined;
function watchMark() {
  seen?.disconnect();
  if (!mark.value || !bar.value) return;
  // Lewat batas ini pinggiran besar dan pinggiran ringkas berada di tinggi yang sama
  seen = new IntersectionObserver(
    ([entry]) => {
      if (entry) compact.value = !entry.isIntersecting && entry.boundingClientRect.top < 200;
    },
    { rootMargin: `-${bar.value.offsetHeight}px 0px 0px 0px` },
  );
  seen.observe(mark.value);
}
onMounted(() => {
  if (!root.value) return;
  width.value = root.value.offsetWidth;
  resize = new ResizeObserver(() => {
    if (!root.value?.offsetWidth) return;
    width.value = root.value.offsetWidth;
    watchMark();
  });
  resize.observe(root.value);
});
onBeforeUnmount(() => {
  resize?.disconnect();
  seen?.disconnect();
});

const over = computed(() => !!props.budget && props.budget.remaining < 0);
const visible = computed(() => {
  // Belum ada budget: koin utuh, belum ada yang terpakai dari jatah
  if (props.budget === null) return 1;
  if (!props.budget?.limit) return 0;
  return props.budget.remaining / props.budget.limit;
});
const hero = computed(() => {
  if (props.budget === undefined) return '';
  return formatPlain(props.budget ? Math.abs(props.budget.remaining) : props.expense);
});
const caption = computed(() => {
  if (props.budget === undefined) return '';
  if (!props.budget) return 'pengeluaran';
  return over.value ? 'lewat budget' : 'sisa budget';
});
const sums = computed(() => [
  { label: 'Pemasukan', value: formatPlain(props.income), tone: 'text-inc' },
  { label: 'Pengeluaran', value: formatPlain(props.expense), tone: 'text-foreground' },
  { label: 'Total', value: formatPlain(props.net), tone: 'text-foreground' },
]);

/** Perkiraan lebar satu angka Gabarito, dalam em */
const DIGIT = 0.5;
/** Ukuran huruf terbesar yang masih muat, turun per 0,5px */
function fit(room: number, max: number, min: number, widthAt: (px: number) => number) {
  let px = max;
  while (px > min && widthAt(px) > room) px -= 0.5;
  return `${px}px`;
}
const heroWidth = (px: number) => hero.value.length * px * DIGIT;
const heroSize = computed(() =>
  md.value ? fit(width.value - 500, 56, 36, heroWidth) : fit(width.value - 196, 34, 22, heroWidth),
);
/** Tiga kolom, masing-masing selebar label atau angkanya; ruang di bawah topi disisakan untuk koin */
const sumsWidth = (px: number) =>
  sums.value.reduce(
    (w, s) => w + Math.max(s.label.length * (md.value ? 7.5 : 6.5), s.value.length * px * DIGIT),
    0,
  );
const sumSize = computed(() =>
  md.value ? fit(width.value - 344, 24, 17, sumsWidth) : fit(width.value - 154, 17, 12, sumsWidth),
);
</script>

<template>
  <!-- Bar yang menempel; di monitor lebar latarnya diteruskan ke tepi layar -->
  <header
    ref="bar"
    class="tx-bar sticky top-0 z-20 bg-background pt-[env(safe-area-inset-top,0px)]"
  >
    <div class="relative z-[1] flex h-11 items-center px-1 md:h-14 md:px-6 lg:h-16">
      <IconButton label="Cari" to="/search" class="md:order-3"
        ><Search aria-hidden="true"
      /></IconButton>
      <!-- Penyeimbang dua tombol kanan supaya bulan tetap di tengah -->
      <span
        v-if="scope !== undefined"
        class="size-11 shrink-0 max-[374px]:hidden md:hidden"
        aria-hidden="true"
      />
      <h1 class="sr-only">Transaksi</h1>
      <MonthNav
        large
        class="md:order-1 md:-ml-1.5 md:flex-none"
        :label="label"
        :long-label="longLabel"
        :hint="hint"
        :can-next="canNext"
        @prev="emit('prev')"
        @next="emit('next')"
        @pick="emit('pick')"
      />
      <div class="hidden flex-1 md:order-2 md:flex md:justify-end">
        <SubTabs
          v-model="view"
          :options="views"
          label="Tampilan transaksi"
          class="hidden w-[470px] lg:flex"
        />
      </div>
      <!-- Cakupan: semua akun (bawaan) atau salah satu total akun -->
      <IconButton
        v-if="scope !== undefined"
        :label="scope ? `Cakupan: ${scope}` : 'Cakupan: semua akun'"
        class="md:order-4"
        @click="emit('scope')"
      >
        <component :is="scope ? Sigma : Layers" aria-hidden="true" />
      </IconButton>
      <IconButton
        :label="filtered ? 'Filter aktif' : 'Filter'"
        to="/filter"
        class="relative md:order-5"
      >
        <ListFilter aria-hidden="true" />
        <span
          v-if="filtered"
          class="absolute right-2 top-2 size-2 rounded-full bg-foreground"
          aria-hidden="true"
        />
      </IconButton>
    </div>

    <!-- Kepala ringkas: hanya tampil setelah kepala besar tergulir lewat -->
    <div
      :class="['tx-compact absolute inset-x-0 top-full', compact && 'is-on']"
      :style="{ height: `${SMALL.height}px` }"
      aria-hidden="true"
    >
      <HatBrim v-bind="SMALL" :width="width" :visible="visible" cover />
      <p class="relative m-0 flex items-baseline gap-2 pl-[18px] leading-[1.3] md:pl-9">
        <b :class="['text-[22px] font-extrabold tracking-[-0.01em]', over && 'text-bad']">{{
          hero
        }}</b>
        <span class="text-label text-muted-foreground">{{ caption }}</span>
      </p>
    </div>
  </header>

  <div ref="root">
    <SubTabs
      v-model="view"
      :options="views"
      label="Tampilan transaksi"
      class="md:max-w-[580px] md:px-7 lg:hidden"
    />
    <div class="relative" :style="{ height: `${BIG.height}px` }">
      <span
        ref="mark"
        class="absolute left-0 h-px w-px"
        :style="{ top: `${BIG.y - SMALL.y}px` }"
        aria-hidden="true"
      />
      <div :class="['tx-big', compact && 'is-off']">
        <HatBrim v-bind="BIG" :width="width" :visible="visible" />
      </div>
      <div
        class="absolute left-[18px] top-1.5 flex items-baseline gap-[9px] md:left-9 md:top-7 md:gap-3"
      >
        <p class="contents">
          <b
            :class="['font-extrabold leading-[1.3] tracking-[-0.02em]', over && 'text-bad']"
            :style="{ fontSize: heroSize }"
            >{{ hero || '\u00A0' }}</b
          >
          <span class="text-body text-muted-foreground md:text-lg">
            {{ caption
            }}<span v-if="budget && !over && pace" class="hidden md:inline">, {{ pace }}</span>
          </span>
        </p>
        <NuxtLink
          v-if="budget === null && canEdit"
          :to="budgetPath"
          class="relative text-body font-semibold underline underline-offset-4 after:absolute after:-inset-3 max-md:absolute max-md:left-0 max-md:top-full max-md:-mt-1 max-md:whitespace-nowrap md:text-lg"
          >Atur budget</NuxtLink
        >
      </div>
      <dl
        class="absolute left-[18px] top-[98px] m-0 flex gap-3.5 md:left-9 md:top-[150px] md:gap-11"
      >
        <div v-for="s in sums" :key="s.label">
          <dt class="text-meta text-muted-foreground md:text-body">{{ s.label }}</dt>
          <dd
            :class="['m-0 font-bold leading-[1.3] tracking-[-0.01em]', s.tone]"
            :style="{ fontSize: sumSize }"
          >
            {{ s.value }}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</template>

<style scoped>
@media (min-width: 1180px) {
  .tx-bar::before {
    content: '';
    position: absolute;
    inset: 0 -100vw;
    background: var(--background);
  }
}
.tx-compact {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 140ms ease,
    visibility 0s 140ms;
}
.tx-compact.is-on {
  opacity: 1;
  visibility: visible;
  transition: opacity 140ms ease;
}
.tx-big {
  transition: opacity 140ms ease;
}
.tx-big.is-off {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .tx-compact,
  .tx-compact.is-on,
  .tx-big {
    transition: none;
  }
}
</style>
