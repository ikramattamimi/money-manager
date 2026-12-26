<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import LineTrend from '@/components/charts/LineTrend.vue';
import CatMark from '@/components/data/CatMark.vue';
import { IOS_TONE } from '@/components/data/tone';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import StepNav from '@/components/ios/StepNav.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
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
import { fitText } from '@/lib/fitText';
import { formatPlain } from '@/lib/format';
import { MONTHS_SHORT, periodOf, periodRange, periodStartDate } from '@/lib/time';

// Rincian satu kategori: nominal periode terpilih, garis setahun sewarna
// kategorinya (ketuk bulan = pindah), sub-kategori dengan persen, lalu
// transaksinya per hari di periode yang sama dengan Statistik. Dari 768px
// transaksinya di kolom kanan.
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

// Grafik per tahun: tahun berjalan hanya sampai bulan ini, tahun lain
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

// Geser daftar transaksi = periode berikutnya/sebelumnya, sama dengan Statistik dan rincian
// budget; nominal dan grafiknya diam di tempat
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
      };
    });
  }
  return (trend.data.value ?? []).map((r) => ({
    key: `${r.year}-${r.month}`,
    label: MONTHS_SHORT[r.month - 1]!,
    value: kind.value === 'income' ? r.income : r.expense,
    current: isCurrent(r.year, r.month),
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

/** Jumlah kategori ini di periode terpilih */
const amount = computed(() => {
  if (isExact.value) return rows.value.reduce((s, t) => s + netAmount(t), 0);
  if (!parentId.value) return slice.value?.value ?? 0;
  return slice.value?.children.find((c) => c.id === id.value)?.value ?? 0;
});
const { md } = useBreakpoint();
const head = ref<HTMLElement>();
const headWidth = useElementWidth(head, 354);
const amountSize = computed(() =>
  fitText(formatPlain(amount.value), headWidth.value, md.value ? 56 : 44, 28),
);
</script>

<template>
  <div class="page-bleed">
    <NavBar
      :title="name"
      :back="parentId ? categories.label(parentId) || 'Kategori' : 'Statistik'"
      :back-to="parentId ? categoryPath(parentId) : '/stats'"
    >
      <template #title>
        <CatMark v-bind="categories.mark(id)" ring :size="md ? 26 : 22" />
        <span class="truncate">{{ name }}</span>
      </template>
      <template #right>
        <StepNav
          class="hidden md:flex"
          :label="bounds.label"
          unit="Periode"
          :can-next="canNext"
          @prev="shift(-1)"
          @next="shift(1)"
        />
      </template>
    </NavBar>

    <SplitPane left="58%" :line="false" full>
      <div class="px-[18px] pb-2 pt-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="truncate text-body text-muted-foreground md:text-row">{{
            bounds.label
          }}</span>
          <StepNav
            class="-mr-3"
            :label="String(viewYear)"
            unit="Tahun"
            :can-prev="canPrevYear"
            :can-next="canNextYear"
            @prev="shiftYear(-1)"
            @next="shiftYear(1)"
          />
        </div>
        <p
          ref="head"
          class="-mt-1.5 mb-2 font-extrabold leading-[1.15] tracking-[-0.03em]"
          :style="{ fontSize: `${amountSize}px` }"
          aria-live="polite"
        >
          {{ formatPlain(amount) }}
        </p>
        <LineTrend
          :year="viewYear"
          :points="points"
          :color="color"
          :loading="isExact ? yearTx.isPlaceholderData.value : trend.isPlaceholderData.value"
          :label="`${name} per bulan, ${viewYear}`"
          @pick="pickMonth"
        />
      </div>

      <div v-if="!isNone && !parentId && slice?.children.length" class="border-t border-sep">
        <GroupedList label="Sub-kategori" :aside="formatPlain(slice.value)">
          <GroupRow
            v-for="c in slice.children"
            :key="c.id"
            class="min-h-14! md:min-h-[62px]!"
            :title="c.label"
            :subtitle="`${pct(c.value)}%`"
            :value="formatPlain(c.value)"
            strong
            :to="
              canOpenSub(id, c.id, slice.children)
                ? categoryPath(subCategoryParam(id, c.id))
                : undefined
            "
            :chevron="canOpenSub(id, c.id, slice.children)"
          />
        </GroupedList>
      </div>

      <template #side>
        <MonthSwipe
          :month-key="swipeKey"
          :loading="isExact ? periodTx.isPlaceholderData.value : results.isPlaceholderData.value"
          :prev-label="neighbor(-1)"
          :next-label="neighbor(1)"
          :can-next="canNext"
          class="min-h-[50dvh]"
          @shift="shift"
        >
          <EmptyCard
            v-if="!pending && !rows.length"
            title="Belum ada transaksi"
            :description="`Tidak ada transaksi ${name} di ${bounds.label}.`"
          />
          <div v-else class="tx-days pb-4">
            <DayGroup
              v-for="d in days"
              :key="d.key"
              :day-key="d.key"
              :income="d.income"
              :expense="d.expense"
              :month="period.kind !== 'month' || monthStartDay > 1"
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
      </template>
    </SplitPane>
  </div>
</template>

<style scoped>
.tx-days > :first-child {
  border-top: 0;
}
</style>
