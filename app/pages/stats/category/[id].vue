<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import { ChevronRight } from '@lucide/vue';
import LineTrend from '@/components/charts/LineTrend.vue';
import { IOS_TONE, TONE_CLASS } from '@/components/data/tone';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import DayGroup from '@/components/money/DayGroup.vue';
import TxRow from '@/components/money/TxRow.vue';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { useCategories } from '@/features/categories/useCategories';
import { useSearch } from '@/features/search/useSearch';
import { statsApi } from '@/features/stats/api';
import { canOpenSub, parseCategoryRef, subCategoryParam } from '@/features/stats/categoryRef';
import { hasNext, shiftPeriod, todayWib } from '@/features/stats/period';
import { statsKeys, useBreakdown, useStatsPeriod, useTrend } from '@/features/stats/useStats';
import { netAmount } from '@/features/transactions/effects';
import { groupByDay } from '@/features/transactions/grouping';
import { useTxDisplay } from '@/features/transactions/useTxDisplay';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { formatRupiah } from '@/lib/format';
import { MONTHS_SHORT, periodOf, periodRange, periodStartDate } from '@/lib/time';

// Rincian satu kategori (mockup stats-category): grafik garis per bulan setahun
// dengan nominal di tiap titik (digeser per tahun, kolom diketuk = pindah bulan), sub-kategori dengan persen, lalu
// transaksinya per hari di periode yang sama dengan Statistik.
// Ketuk sub-kategori = rinciannya di halaman yang sama bentuknya.
// Bentuk alamat (sub-kategori, umum, tanpa kategori) ada di categoryRef.ts.
definePageMeta({ layout: 'app' });

const route = useRoute();
const target = computed(() => parseCategoryRef(String(route.params.id)));
const id = computed(() => target.value.id ?? 'none');
const kind = computed<'expense' | 'income'>(() =>
  route.query.type === 'income' ? 'income' : 'expense',
);
const categories = useCategories();
const { bookId } = useActiveBook();
/** "Tanpa kategori" dan "(umum)": dibaca langsung karena RPC selalu mengikutkan sub-kategori */
const isExact = computed(() => target.value.exact);
const isNone = computed(() => target.value.id === null);
const name = computed(() => {
  if (isNone.value) return 'Tanpa kategori';
  const label = categories.label(id.value) || 'Kategori';
  return isExact.value ? `${label} (umum)` : label;
});
/** Kategori utama di atas halaman ini; null = halaman ini sendiri kategori utama */
const parentId = computed(() => {
  if (isNone.value) return null;
  return isExact.value ? id.value : (categories.byId.value.get(id.value)?.parent_id ?? null);
});
const rootId = computed(() => parentId.value ?? id.value);
const categoryPath = (param: string) => `/stats/category/${param}?type=${kind.value}`;
useHead({ title: () => `${name.value} · Statistik` });

const { period, bounds, monthStartDay } = useStatsPeriod();
const { slices } = useBreakdown(kind);
const slice = computed(() => slices.value.find((s) => s.id === rootId.value) ?? null);
const tone = computed(
  () => slice.value?.tone ?? (isNone.value ? 'neutral' : categories.tone(rootId.value)),
);
const color = computed(() => `var(--tone-${IOS_TONE[tone.value]})`);
const pct = (v: number) => (slice.value?.value ? Math.round((v / slice.value.value) * 100) : 0);

// Chart digeser per tahun: tahun berjalan hanya sampai bulan ini, tahun lain
// penuh Jan–Des. Tahun yang tampil mengikuti bulan terpilih bila berpindah
// tahun lewat panah/geser halaman.
const MAX_YEARS_BACK = 11;
const today = computed(() => periodOf(todayWib(), monthStartDay.value));
const viewYear = ref(bounds.value.endYear);
watch(
  () => bounds.value.endYear,
  (y) => (viewYear.value = y),
);
const viewEnd = computed(() => ({
  year: viewYear.value,
  month: viewYear.value >= today.value.year ? today.value.month : 12,
}));
const canPrevYear = computed(() => viewYear.value > today.value.year - MAX_YEARS_BACK);
const canNextYear = computed(() => viewYear.value < today.value.year);
function shiftYear(delta: 1 | -1) {
  viewYear.value += delta;
}

// Geser isi = periode berikutnya/sebelumnya, sama dengan Statistik dan rincian budget:
// grafik diam di tempat, hanya daftar di bawahnya yang bergeser
const canNext = computed(() => hasNext(period.value, new Date(), monthStartDay.value));
const shift = (delta: number) =>
  (period.value = shiftPeriod(period.value, delta, monthStartDay.value));
const neighbor = (delta: number) => {
  const p = shiftPeriod(period.value, delta, monthStartDay.value);
  if (p.kind === 'month') return MONTHS_SHORT[Number(p.anchor.slice(5, 7)) - 1] ?? '';
  if (p.kind === 'year') return p.anchor.slice(0, 4);
  return delta < 0 ? 'Sebelumnya' : 'Berikutnya';
};
const swipeKey = computed(() => `${period.value.kind}:${bounds.value.from}`);

const trend = useTrend(
  () => viewEnd.value.month,
  computed(() => (isExact.value ? null : id.value)),
  viewEnd,
);
// Umum / tanpa kategori: transaksi setahun dibaca sekali untuk grafik, dijumlah per
// periode bulan di sini. Daftarnya dibaca terpisah karena grafik bisa digeser ke tahun lain.
const yearRange = computed(() => ({
  from: periodRange(viewEnd.value.year, 1, monthStartDay.value).from,
  to: periodRange(viewEnd.value.year, viewEnd.value.month, monthStartDay.value).to,
}));
const useExactTx = (range: Ref<{ from: string; to: string }>) =>
  useQuery({
    queryKey: computed(() =>
      statsKeys.exact(bookId.value, range.value.from, range.value.to, kind.value, target.value.id),
    ),
    queryFn: () =>
      statsApi.exactCategory(
        bookId.value!,
        range.value.from,
        range.value.to,
        kind.value,
        target.value.id,
      ),
    enabled: computed(() => isExact.value && !!bookId.value),
    placeholderData: keepWithinBook(bookId),
  });
const yearTx = useExactTx(yearRange);
const periodTx = useExactTx(bounds);

const points = computed(() => {
  const isCurrent = (y: number, m: number) =>
    y === bounds.value.endYear && m === bounds.value.endMonth;
  if (isExact.value) {
    const sums = new Map<string, number>();
    for (const t of yearTx.data.value ?? []) {
      const p = periodOf(t.occurred_at, monthStartDay.value);
      const key = `${p.year}-${p.month}`;
      sums.set(key, (sums.get(key) ?? 0) + netAmount(t));
    }
    return Array.from({ length: viewEnd.value.month }, (_, i) => {
      const y = viewEnd.value.year;
      const m = i + 1;
      return {
        key: `${y}-${m}`,
        label: MONTHS_SHORT[m - 1]!,
        value: sums.get(`${y}-${m}`) ?? 0,
        current: isCurrent(y, m),
        now: y === today.value.year && m === today.value.month,
      };
    });
  }
  return (trend.data.value ?? []).map((r) => ({
    key: `${r.year}-${r.month}`,
    label: MONTHS_SHORT[r.month - 1]!,
    value: kind.value === 'income' ? r.income : r.expense,
    current: isCurrent(r.year, r.month),
    now: r.year === today.value.year && r.month === today.value.month,
  }));
});
/** Ketuk kolom: Statistik pindah ke bulan itu (periode jadi bulanan) */
function pickMonth(key: string) {
  const [y, m] = key.split('-').map(Number) as [number, number];
  period.value = { kind: 'month', anchor: periodStartDate(y, m, monthStartDay.value) };
}

const filters = computed(() =>
  isExact.value
    ? {
        query: '',
        type: null,
        accountId: null,
        categoryId: null,
        from: null,
        to: null,
        min: null,
        max: null,
      }
    : {
        query: '',
        type: kind.value,
        accountId: null,
        categoryId: id.value,
        from: bounds.value.from,
        to: bounds.value.to,
        min: null,
        max: null,
      },
);
const results = useSearch(filters, ref(0));
const rows = computed(() =>
  isExact.value ? (periodTx.data.value ?? []) : (results.data.value?.rows ?? []),
);
const pending = computed(() =>
  isExact.value ? periodTx.isPending.value : results.isPending.value,
);
const { rowView } = useTxDisplay();
const editor = useTxEditor();
const days = computed(() => groupByDay(rows.value));
const NuxtLink = resolveComponent('NuxtLink');
</script>

<template>
  <div
    class="-mx-3 -mt-[calc(env(safe-area-inset-top,0px)+8px)] md:mx-0 md:mt-0 md:flow-root md:overflow-clip md:rounded-2xl"
  >
    <NavBar
      :title="name"
      :back="parentId ? categories.label(parentId) || 'Kategori' : 'Statistik'"
      :back-to="parentId ? categoryPath(parentId) : '/stats'"
      line
    />

    <MonthSwipe
      :month-key="swipeKey"
      :loading="isExact ? periodTx.isPlaceholderData.value : results.isPlaceholderData.value"
      :prev-label="neighbor(-1)"
      :next-label="neighbor(1)"
      :can-next="canNext"
      class="min-h-[60dvh]"
      @shift="shift"
    >
      <template #fixed>
        <div class="bg-card px-4 pb-1.5 pt-3.5">
          <b class="text-body">{{ bounds.label }}</b>
          <LineTrend
            class="mt-2"
            :year="viewYear"
            :can-prev="canPrevYear"
            :can-next="canNextYear"
            :points="points"
            :color="color"
            :loading="isExact ? yearTx.isPlaceholderData.value : trend.isPlaceholderData.value"
            :label="`${name} per bulan, ${viewYear}`"
            @pick="pickMonth"
            @year="shiftYear"
          />
        </div>
      </template>

      <GroupedList
        v-if="!isNone && !parentId"
        :label="`Sub-kategori · ${bounds.label}`"
        :aside="formatRupiah(slice?.value ?? 0)"
      >
        <p v-if="!slice?.children.length" class="m-0 px-4 py-3.5 text-note text-muted-foreground">
          Tidak ada transaksi di periode ini.
        </p>
        <component
          :is="canOpenSub(id, c.id, slice!.children) ? NuxtLink : 'div'"
          v-for="c in slice?.children ?? []"
          :key="c.id"
          :to="
            canOpenSub(id, c.id, slice!.children)
              ? categoryPath(subCategoryParam(id, c.id))
              : undefined
          "
          class="sub-row flex min-h-12 items-center gap-3 py-1.5 pl-4 pr-3.5"
        >
          <span
            :class="[
              'grid h-5 min-w-10 place-items-center rounded-full text-2xs font-bold',
              TONE_CLASS[tone],
            ]"
            >{{ pct(c.value) }}%</span
          >
          <b class="min-w-0 flex-1 truncate text-label font-medium">{{ c.label }}</b>
          <span class="shrink-0 text-amount font-semibold">{{ formatRupiah(c.value) }}</span>
          <ChevronRight
            v-if="canOpenSub(id, c.id, slice!.children)"
            class="size-[18px] shrink-0 text-chevron"
            stroke-width="2.6"
            aria-hidden="true"
          />
        </component>
      </GroupedList>

      <EmptyCard
        v-if="!pending && !rows.length"
        title="Belum ada transaksi"
        :description="`Tidak ada transaksi ${name} di ${bounds.label}.`"
      />
      <div v-else class="pb-4">
        <DayGroup
          v-for="d in days"
          :key="d.key"
          :day-key="d.key"
          :income="d.income"
          :expense="d.expense"
          month
        >
          <TxRow
            v-for="t in d.items"
            :id="t.id"
            :key="t.id"
            v-bind="rowView(t)"
            :selectable="false"
            @open="editor.edit(t)"
          />
        </DayGroup>
      </div>
    </MonthSwipe>
  </div>
</template>

<style scoped>
.sub-row {
  position: relative;
  transition: background-color 120ms ease;
}
a.sub-row:active {
  background: var(--fill-press);
}
.sub-row + .sub-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: 16px;
  right: 0;
  height: 0.5px;
  background: var(--sep);
}
</style>
