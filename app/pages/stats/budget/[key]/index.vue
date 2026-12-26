<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import { Pencil } from '@lucide/vue';
import BudgetChart from '@/components/charts/BudgetChart.vue';
import BudgetLine from '@/components/charts/BudgetLine.vue';
import CatCoin from '@/components/data/CatCoin.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import IconButton from '@/components/ios/IconButton.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import StepNav from '@/components/ios/StepNav.vue';
import SummaryStrip from '@/components/ios/SummaryStrip.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
import DayGroup from '@/components/money/DayGroup.vue';
import TxRow from '@/components/money/TxRow.vue';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { dailyShare, paceDays, paceLabel } from '@/features/budgets/pace';
import { BUDGET_WORDS, shiftSlot, slotBounds, slotShort } from '@/features/budgets/period';
import { reachedText, slotTimeline } from '@/features/budgets/timeline';
import { useBudgetSlot } from '@/features/budgets/useBudgetSlot';
import { useBudgetStatus, useBudgetTrend } from '@/features/budgets/useBudgets';
import { useCategories } from '@/features/categories/useCategories';
import { useSearch } from '@/features/search/useSearch';
import { statsApi } from '@/features/stats/api';
import { statsKeys } from '@/features/stats/useStats';
import { transactionsApi } from '@/features/transactions/api';
import { groupByDay } from '@/features/transactions/grouping';
import { useTxDisplay } from '@/features/transactions/useTxDisplay';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { formatPlain } from '@/lib/format';

// Rincian budget: Budget / Terpakai / Sisa, laju dalam hari dengan garis periode
// dan penanda bukti, batang setahun dengan garis batas (ketuk batang = pindah
// periode), lalu transaksinya. Geser daftar = periode sebelumnya/berikutnya.
// Dari 768px transaksinya di kolom kanan.
// Pensil = ubah nominal. /stats/budget/total, /<id kategori>, atau /other
// (pengeluaran di luar kategori yang punya budget). ?period=weekly&start=2026-12-21
definePageMeta({ layout: 'app' });

const route = useRoute();
const { bookId, canEdit, monthStartDay } = useActiveBook();
const { slot, current, shift, canNext, label: rangeLabel, key: slotKey } = useBudgetSlot();
const words = computed(() => BUDGET_WORDS[slot.value.period]);
// Periode ikut di URL supaya kembali/muat ulang tetap di periode yang sama. Lewat
// history.replaceState, bukan navigateTo: navigasi router tiap ganti periode
// membuat halaman (termasuk bar navigasi) dirender ulang dan berkedip.
watch(slot, (s) => {
  const url = new URL(window.location.href);
  url.searchParams.set('period', s.period);
  url.searchParams.set('start', s.start);
  window.history.replaceState(window.history.state, '', url);
});

const categories = useCategories();
const { views } = useBudgetStatus(slot);

const key = computed(() => String(route.params.key));
const isOther = computed(() => key.value === 'other');
const categoryId = computed(() => (key.value === 'total' || isOther.value ? null : key.value));
const title = computed(() =>
  isOther.value
    ? 'Lainnya'
    : categoryId.value
      ? categories.label(categoryId.value, true) || 'Budget'
      : 'Semua pengeluaran',
);
/** Koin sewarna kategori (sub memakai warna induknya); total dan Lainnya tanpa koin */
const tone = computed(() => {
  if (!categoryId.value) return null;
  const parent = categories.byId.value.get(categoryId.value)?.parent_id;
  return categories.tone(parent ?? categoryId.value);
});
useHead({ title: () => `Budget ${title.value}` });

const budget = computed(
  () => views.value.find((v) => (v.category_id ?? 'total') === key.value) ?? null,
);
const range = computed(() => slotBounds(slot.value, monthStartDay.value));

// ---------- transaksi periode ini ----------
// Kategori/total lewat pencarian (sub-kategori ikut); Lainnya dari daftar periode
const filters = computed(() => ({
  query: '',
  type: isOther.value ? null : ('expense' as const),
  accountId: null,
  categoryId: isOther.value ? null : categoryId.value,
  from: isOther.value ? null : range.value.from,
  to: isOther.value ? null : range.value.to,
  min: null,
  max: null,
}));
const search = useSearch(filters, ref(0));
const periodTx = useQuery({
  queryKey: computed(() => [
    ...statsKeys.all,
    'budget-other',
    bookId.value,
    range.value.from,
    range.value.to,
  ]),
  // Jumlah dihitung database: daftar dibatasi, jadi tidak bisa dijumlah sendiri
  queryFn: async () => {
    const { from, to } = range.value;
    const [list, breakdown] = await Promise.all([
      transactionsApi.listRange(bookId.value!, from, to),
      statsApi.breakdown(bookId.value!, from, to, 'expense'),
    ]);
    return { list, breakdown };
  },
  enabled: computed(() => !!bookId.value && isOther.value),
  placeholderData: keepWithinBook(bookId),
});
/** Kategori yang sudah punya budget, termasuk sub dari induk yang punya budget */
const covered = computed(() => {
  const ids = new Set(views.value.flatMap((v) => (v.category_id ? [v.category_id] : [])));
  return (id: string | null) => {
    if (!id) return false;
    const parent = categories.byId.value.get(id)?.parent_id;
    return ids.has(id) || (!!parent && ids.has(parent));
  };
});
const otherRows = computed(() =>
  (periodTx.data.value?.list ?? []).filter(
    (t) => t.type === 'expense' && !t.is_adjustment && !covered.value(t.category_id),
  ),
);
const rows = computed(() => (isOther.value ? otherRows.value : (search.data.value?.rows ?? [])));
const pending = computed(() => (isOther.value ? periodTx.isPending.value : search.isPending.value));
const days = computed(() => groupByDay(rows.value));
const otherSum = computed(() =>
  (periodTx.data.value?.breakdown ?? [])
    .filter((b) => !covered.value(b.category_id))
    .reduce((s, b) => ({ total: s.total + b.total, count: s.count + b.tx_count }), {
      total: 0,
      count: 0,
    }),
);
/** Jumlah semua transaksi; daftar hanya memuat yang terbaru (terasa di budget tahunan) */
const txCount = computed(() =>
  isOther.value ? otherSum.value.count : (search.data.value?.count ?? 0),
);

const strip = computed(() => {
  if (isOther.value)
    return [
      { label: 'Tanpa budget', value: formatPlain(otherSum.value.total) },
      { label: 'Transaksi', value: String(otherSum.value.count) },
    ];
  const b = budget.value;
  const spent = b?.spent ?? search.data.value?.expense ?? 0;
  return [
    { label: 'Budget', value: formatPlain(b?.limit ?? 0) },
    { label: 'Terpakai', value: formatPlain(spent) },
    {
      label: 'Sisa',
      value: formatPlain((b?.limit ?? 0) - spent),
      tone: (b?.limit ?? 0) - spent < 0 ? ('bad' as const) : undefined,
    },
  ];
});

// ---------- laju ----------
const { md } = useBreakpoint();
const time = computed(() => slotTimeline(slot.value, monthStartDay.value));
/** Periode berjalan: hemat atau boros berapa hari; selain itu persentase terpakainya */
const pace = computed(() => {
  const b = budget.value;
  if (!b?.limit) return null;
  const days = time.value.running ? paceDays(b, time.value.today, time.value.days) : null;
  const text = days === null ? `terpakai ${Math.round(b.ratio * 100)}%` : paceLabel(days);
  return {
    text: text.charAt(0).toUpperCase() + text.slice(1),
    bad: days === null ? b.remaining < 0 : days < 0,
    share: formatPlain(dailyShare(b.limit, time.value.days)),
  };
});

// ---------- grafik ----------
// Setahun penuh seperti rincian kategori: digeser per tahun, tahun berjalan
// hanya sampai periode ini. Tahun yang tampil mengikuti periode terpilih bila
// berpindah tahun lewat panah/geser halaman. Budget tahunan: 6 tahun terakhir.
const MAX_YEARS_BACK = 11;
const yearly = computed(() => slot.value.period === 'yearly');
const slotYear = computed(() => Number(slot.value.start.slice(0, 4)));
const thisYear = computed(() => Number(current.value.start.slice(0, 4)));
const viewYear = ref(slotYear.value);
watch(slotYear, (y) => (viewYear.value = y));
const canPrevYear = computed(
  () => !yearly.value && viewYear.value > thisYear.value - MAX_YEARS_BACK,
);
const canNextYear = computed(() => !yearly.value && viewYear.value < thisYear.value);
function shiftYear(delta: 1 | -1) {
  viewYear.value += delta;
}
const kind = computed(() => slot.value.period);
const trend = useBudgetTrend(
  kind,
  viewYear,
  categoryId,
  computed(() => !isOther.value),
);
const chart = computed(() =>
  (trend.data.value ?? []).map((r) => ({
    key: r.start_on,
    label: slotShort({ period: kind.value, start: r.start_on }),
    spent: r.spent,
    budget: r.amount,
    selected: r.start_on === slot.value.start,
  })),
);
function pickSlot(start: string) {
  slot.value = { period: kind.value, start };
}

/** Batas periode terpilih untuk kepala grafik; kosong = belum ada budget */
const chartLimit = computed(() =>
  budget.value?.limit ? `Batas ${formatPlain(budget.value.limit)}` : '',
);

const neighbor = (d: number) => slotShort(shiftSlot(slot.value, d, monthStartDay.value));
const { rowView } = useTxDisplay();
const editor = useTxEditor();
</script>

<template>
  <div class="page-bleed">
    <NavBar :title="title" back="Budget" back-to="/stats">
      <template #title>
        <CatCoin v-if="tone" :tone="tone" :size="md ? 26 : 22" />
        <span class="truncate">{{ title }}</span>
      </template>
      <template #aside>
        <StepNav
          :label="rangeLabel"
          :unit="words.Unit"
          :can-next="canNext"
          @prev="shift(-1)"
          @next="shift(1)"
        />
      </template>
      <template #right>
        <IconButton
          v-if="canEdit && !isOther"
          label="Ubah nominal budget"
          :to="`/stats/budget/${key}/edit?${slotKey}`"
        >
          <Pencil aria-hidden="true" />
        </IconButton>
      </template>
    </NavBar>

    <SplitPane left="58%" :line="false" full>
      <SummaryStrip :items="strip" />
      <p v-if="isOther" class="m-0 px-[18px] pb-4 pt-1 text-body text-muted-foreground">
        Pengeluaran di kategori yang belum punya budget {{ words.adj }}.
      </p>
      <div v-if="pace && budget" class="px-[18px] pb-4 pt-2 md:pb-5 md:pt-3">
        <p class="m-0 flex flex-wrap items-baseline justify-between gap-x-3">
          <b
            :class="[
              'text-2xl font-extrabold leading-snug tracking-[-0.01em] md:text-[34px]',
              pace.bad && 'text-bad',
            ]"
            >{{ pace.text }}</b
          >
          <span class="text-body text-muted-foreground md:text-row"
            >jatah {{ pace.share }} per hari</span
          >
        </p>
        <BudgetLine
          class="mt-2.5 md:mt-3.5"
          :amounts="budget"
          :time="time"
          :marker="md ? 62 : 50"
          :bar="md ? 11 : 9"
          labels
        />
        <p class="m-0 mt-2 text-row text-muted-foreground md:text-bar">
          {{ reachedText(budget, time) }}.
        </p>
      </div>
      <div v-if="!isOther" class="border-t border-sep px-[18px] pb-3.5 pt-1.5">
        <div class="mb-1 flex min-h-11 items-center justify-between gap-3 md:mb-2">
          <b v-if="yearly" class="text-row font-bold">6 tahun terakhir</b>
          <StepNav
            v-else
            class="-ml-3"
            :label="String(viewYear)"
            unit="Tahun"
            :can-prev="canPrevYear"
            :can-next="canNextYear"
            @prev="shiftYear(-1)"
            @next="shiftYear(1)"
          />
          <span class="truncate text-label text-muted-foreground md:text-body">{{
            chartLimit
          }}</span>
        </div>
        <BudgetChart
          :year="viewYear"
          :period="kind"
          :can-prev="canPrevYear"
          :can-next="canNextYear"
          :points="chart"
          :loading="trend.isPlaceholderData.value"
          :label="`Budget dan pengeluaran ${title} per ${words.unit}${yearly ? '' : `, ${viewYear}`}`"
          @pick="pickSlot"
          @year="shiftYear"
        />
      </div>

      <template #side>
        <MonthSwipe
          :month-key="slotKey"
          :can-next="canNext"
          :loading="isOther ? periodTx.isPlaceholderData.value : search.isPlaceholderData.value"
          :prev-label="neighbor(-1)"
          :next-label="neighbor(1)"
          class="min-h-[50dvh]"
          @shift="shift"
        >
          <EmptyCard
            v-if="!pending && !rows.length"
            title="Belum ada pengeluaran"
            :description="`Tidak ada pengeluaran ${title} di periode ini.`"
          />
          <div v-else class="tx-days pb-4">
            <DayGroup
              v-for="d in days"
              :key="d.key"
              :day-key="d.key"
              :income="d.income"
              :expense="d.expense"
              :month="slot.period !== 'monthly' || monthStartDay > 1"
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
            <p
              v-if="txCount > rows.length"
              class="mx-[18px] mb-0 mt-3 text-center text-label text-muted-foreground"
            >
              Menampilkan {{ rows.length }} transaksi terbaru dari {{ txCount }}.
            </p>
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
