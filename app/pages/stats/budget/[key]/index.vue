<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import { ChevronLeft, ChevronRight, Layers, Pencil, PiggyBank } from '@lucide/vue';
import BudgetChart from '@/components/charts/BudgetChart.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import IconButton from '@/components/ios/IconButton.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import SummaryStrip from '@/components/ios/SummaryStrip.vue';
import DayGroup from '@/components/money/DayGroup.vue';
import TxRow from '@/components/money/TxRow.vue';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { BUDGET_WORDS, shiftSlot, slotBounds, slotShort } from '@/features/budgets/period';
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
import { formatRupiah } from '@/lib/format';

// Rincian budget (mockup budget-detail): strip Budget / Terpakai / Sisa,
// grafik garis budget + batang terpakai setahun (digeser per tahun seperti
// rincian kategori, kolom diketuk = pindah periode), lalu transaksinya. Geser isi = periode sebelumnya/berikutnya.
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
const style = computed(() =>
  categoryId.value
    ? categories.style(categoryId.value)
    : {
        icon: isOther.value ? Layers : PiggyBank,
        tone: isOther.value ? ('neutral' as const) : ('primary' as const),
      },
);
useHead({ title: () => `Budget ${title.value} · Money Manager` });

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
      { label: 'Tanpa budget', value: formatRupiah(otherSum.value.total), tone: 'exp' as const },
      { label: 'Transaksi', value: String(otherSum.value.count) },
    ];
  const b = budget.value;
  const spent = b?.spent ?? search.data.value?.expense ?? 0;
  return [
    { label: 'Budget', value: formatRupiah(b?.limit ?? 0) },
    { label: 'Terpakai', value: formatRupiah(spent), tone: 'exp' as const },
    {
      label: 'Sisa',
      value: formatRupiah((b?.limit ?? 0) - spent),
      tone: (b?.limit ?? 0) - spent < 0 ? ('exp' as const) : undefined,
    },
  ];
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
    now: r.start_on === current.value.start,
  })),
);
function pickSlot(start: string) {
  slot.value = { period: kind.value, start };
}

const neighbor = (d: number) => slotShort(shiftSlot(slot.value, d, monthStartDay.value));
const { rowView } = useTxDisplay();
const editor = useTxEditor();
</script>

<template>
  <div
    class="-mx-3 -mt-[calc(env(safe-area-inset-top,0px)+8px)] md:mx-0 md:mt-0 md:flow-root md:overflow-clip md:rounded-2xl"
  >
    <NavBar :title="title" back="Budget" back-to="/stats">
      <template #title>
        <span class="flex items-center justify-center gap-1.5">
          <ToneIcon :icon="style.icon" :tone="style.tone" size="xs" />{{ title }}
        </span>
      </template>
      <template #right>
        <IconButton
          v-if="canEdit && !isOther"
          label="Ubah nominal budget"
          accent
          :to="`/stats/budget/${key}/edit?${slotKey}`"
        >
          <Pencil class="!size-5" aria-hidden="true" />
        </IconButton>
      </template>
      <div class="flex items-center justify-center gap-0.5 pb-1.5">
        <button
          type="button"
          :aria-label="`${words.Unit} sebelumnya`"
          class="grid size-11 place-items-center rounded-xl active:bg-fill-press"
          @click="shift(-1)"
        >
          <ChevronLeft class="size-5" stroke-width="2.2" aria-hidden="true" />
        </button>
        <span class="min-w-[190px] text-center text-bar font-semibold tracking-[-0.02em]">{{
          rangeLabel
        }}</span>
        <button
          type="button"
          :aria-label="`${words.Unit} berikutnya`"
          :disabled="!canNext"
          class="grid size-11 place-items-center rounded-xl active:bg-fill-press disabled:opacity-30"
          @click="shift(1)"
        >
          <ChevronRight class="size-5" stroke-width="2.2" aria-hidden="true" />
        </button>
      </div>
    </NavBar>

    <SummaryStrip :items="strip" />

    <MonthSwipe
      :month-key="slotKey"
      :can-next="canNext"
      :loading="isOther ? periodTx.isPlaceholderData.value : search.isPlaceholderData.value"
      :prev-label="neighbor(-1)"
      :next-label="neighbor(1)"
      class="min-h-[60dvh]"
      @shift="shift"
    >
      <template #fixed>
        <div
          v-if="!isOther"
          class="bg-card px-2 pb-2.5 pt-2.5 shadow-[inset_0_-0.5px_0_var(--sep)]"
        >
          <BudgetChart
            :year="viewYear"
            :can-prev="canPrevYear"
            :can-next="canNextYear"
            :points="chart"
            :loading="trend.isPlaceholderData.value"
            :label="`Budget dan pengeluaran ${title} per ${words.unit}${yearly ? '' : `, ${viewYear}`}`"
            :hide-year="yearly"
            @pick="pickSlot"
            @year="shiftYear"
          />
        </div>
      </template>
      <p v-if="isOther" class="mx-8 mb-0 mt-3 text-note text-muted-foreground">
        Pengeluaran di kategori yang belum punya budget {{ words.adj }}.
      </p>

      <EmptyCard
        v-if="!pending && !rows.length"
        title="Belum ada data"
        :description="`Tidak ada pengeluaran ${title} di periode ini.`"
      />
      <div v-else class="pb-4">
        <DayGroup
          v-for="d in days"
          :key="d.key"
          :day-key="d.key"
          :income="d.income"
          :expense="d.expense"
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
          class="mx-8 mb-0 mt-3 text-center text-note text-muted-foreground"
        >
          Menampilkan {{ rows.length }} transaksi terbaru dari {{ txCount }}.
        </p>
      </div>
    </MonthSwipe>
  </div>
</template>
