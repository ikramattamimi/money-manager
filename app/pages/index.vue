<script setup lang="ts">
import { Check, Layers, ListFilter, Sigma } from '@lucide/vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
import BulkTxBar from '@/components/money/BulkTxBar.vue';
import DayGroup from '@/components/money/DayGroup.vue';
import DayPanel from '@/components/money/DayPanel.vue';
import DaySheet from '@/components/money/DaySheet.vue';
import FlowRow from '@/components/money/FlowRow.vue';
import MonthSummary from '@/components/money/MonthSummary.vue';
import PendingRecurring from '@/components/money/PendingRecurring.vue';
import TxCalendar from '@/components/money/TxCalendar.vue';
import TxHead from '@/components/money/TxHead.vue';
import TxRow from '@/components/money/TxRow.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { budgetTotal, paceDays, paceLabel } from '@/features/budgets/pace';
import { slotQuery, type BudgetSlot } from '@/features/budgets/period';
import { useBudgetStatus } from '@/features/budgets/useBudgets';
import { useCategories } from '@/features/categories/useCategories';
import type { Transaction } from '@/features/transactions/api';
import { summarize } from '@/features/transactions/effects';
import {
  dayParts,
  dayRange,
  groupByDay,
  sumsByDay,
  weeksOf,
  type WeekRow,
} from '@/features/transactions/grouping';
import { useTxSelection } from '@/features/transactions/useBulk';
import { useTxDisplay } from '@/features/transactions/useTxDisplay';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { useTxFilter } from '@/features/transactions/useTxFilter';
import {
  useMonthsOverview,
  useMonthTransactions,
  useTxHighlight,
  useYearsOverview,
} from '@/features/transactions/useTransactions';
import { formatPlain } from '@/lib/format';
import { dayKey, jakartaParts, MONTHS_LONG, periodDays, periodRangeLabel } from '@/lib/time';

// Tab Transaksi: kepala bertopi (TxHead: bulan, sisa budget, tiga jumlah),
// lalu salah satu dari lima tampilan.
// Geser daftar = pindah bulan; kepala tanggal = catat di tanggal itu;
// tahan baris = pilih banyak. Semua ukuran hanya menampilkan daftar; form catat
// dibuka lewat tombol + (dialog di iPad/desktop).
definePageMeta({ layout: 'app' });
useHead({ title: 'Transaksi' });

const { canEdit, monthStartDay } = useActiveBook();
const { md } = useBreakpoint();
const editor = useTxEditor();
const highlight = useTxHighlight();
const categories = useCategories();
const { rowView } = useTxDisplay();
const selection = useTxSelection();
const filter = useTxFilter();

// ---------- bulan ----------
const todayKey = dayKey(new Date());
const selected = useSelectedMonth();
const { year, month, rangeHint } = selected;
watch(monthStartDay, () => selected.goToday());
const swipeKey = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}`);
const pickerOpen = ref(false);

// Ketuk ulang tab Transaksi (lewat state bersama tab bar) = kembali ke hari ini
const retap = useState('nav:retap:tx', () => 0);
watch(retap, () => {
  selected.goToday();
  view.value = 'daily';
});

const VIEWS = [
  { value: 'daily', label: 'Harian' },
  { value: 'calendar', label: 'Kalender' },
  { value: 'weekly', label: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'summary', label: 'Ringkasan' },
] as const;
type View = (typeof VIEWS)[number]['value'];
const view = useState<View>('tx:view', () => 'daily');
// Tampilan Tahunan lama sudah masuk ke Bulanan
if (!VIEWS.some((v) => v.value === view.value)) view.value = 'monthly';
watch([view, year, month], () => selection.stop());
onBeforeUnmount(() => selection.stop());

// ---------- cakupan: total yang tampil di Transaksi (mis. Uang bulanan) atau semua ----------
const { totalViews } = useAccounts();
// Bawaan semua akun; total dipilih lewat tombol di samping Filter (null = semua akun)
const scopeChoice = useState<string | null>('tx:scope', () => null);
const scope = computed(
  () => (scopeChoice.value && totalViews.value.find((t) => t.id === scopeChoice.value)) || null,
);
const scopeOpen = ref(false);
function pickScope(id: string | null) {
  scopeChoice.value = id;
  scopeOpen.value = false;
}
const scopeId = computed(() => scope.value?.id ?? null);
const scopeIds = computed(() =>
  scope.value ? new Set(scope.value.accounts.map((a) => a.id)) : null,
);
watch(scopeId, () => selection.stop());

// ---------- data ----------
const {
  data: txs,
  isPending,
  isPlaceholderData: switching,
  error,
} = useMonthTransactions(year, month, { keep: true });
const rootOf = (id: string | null) =>
  id ? (categories.byId.value.get(id)?.parent_id ?? id) : null;
const list = computed(() => {
  const ids = scopeIds.value;
  const scoped = ids
    ? (txs.value ?? []).filter(
        (t) => ids.has(t.account_id) || (!!t.to_account_id && ids.has(t.to_account_id)),
      )
    : (txs.value ?? []);
  return filter.apply(scoped, rootOf);
});
const summary = computed(() => summarize(list.value));
const days = computed(() => groupByDay(list.value));
const sums = computed(() => sumsByDay(list.value));
const periodKeys = computed(() => periodDays(year.value, month.value, monthStartDay.value));
const weeks = computed(() => weeksOf(periodKeys.value, sums.value, todayKey));
const weekLabel = (w: WeekRow) => dayRange(w.from, w.to);
const weekSub = (w: WeekRow) =>
  w.current
    ? 'Minggu ini'
    : `${Math.round((Date.parse(w.to) - Date.parse(w.from)) / 864e5) + 1} hari`;

/** Buka Harian dan gulir ke satu hari */
function openDaily(key: string) {
  view.value = 'daily';
  nextTick(() => document.getElementById(`day-${key}`)?.scrollIntoView());
}
/** Mingguan di HP: ketuk minggu = Harian di hari terbaru minggu itu */
function openWeek(w: WeekRow) {
  const day = days.value.find((d) => d.key >= w.from && d.key <= w.to);
  if (day) openDaily(day.key);
  else view.value = 'daily';
}
// Layar lebar: minggu terpilih dan hari-harinya di kolom kanan
const weekFrom = ref('');
const weekOpen = computed(
  () =>
    weeks.value.find((w) => w.from === weekFrom.value) ??
    weeks.value.find((w) => w.current) ??
    weeks.value.find((w) => w.income || w.expense) ??
    weeks.value[0],
);
const weekDays = computed(() => {
  const w = weekOpen.value;
  if (!w) return [];
  return periodKeys.value
    .filter((k) => k >= w.from && k <= w.to && (k <= todayKey || sums.value[k]))
    .reverse()
    .map((key) => ({ key, ...dayParts(key), ...(sums.value[key] ?? { income: 0, expense: 0 }) }));
});
const pickWeek = (w: WeekRow) => (md.value ? (weekFrom.value = w.from) : openWeek(w));

// ---------- sisa budget di kepala ----------
const budgetSlot = computed<BudgetSlot>(() => ({
  period: 'monthly',
  start: `${swipeKey.value}-01`,
}));
const budgetStatus = useBudgetStatus(budgetSlot);
const budget = computed(() =>
  budgetStatus.query.isPending.value ? undefined : budgetTotal(budgetStatus.views.value),
);
/** Hanya bulan berjalan yang punya laju: hari ini hari ke berapa dari periode */
const pace = computed(() =>
  budget.value
    ? paceLabel(
        paceDays(budget.value, periodKeys.value.indexOf(todayKey) + 1, periodKeys.value.length),
      )
    : '',
);

// ---------- bulanan dan tahunan ----------
const { data: overview } = useMonthsOverview(year, scopeId);
const months = computed(() =>
  (overview.value ?? [])
    .slice()
    .sort((a, b) => b.month - a.month)
    .map((m) => ({ ...m, net: m.income - m.expense })),
);
const isMonthly = computed(() => view.value === 'monthly');
const { data: yearsData } = useYearsOverview(isMonthly, scopeId);
const years = computed(() =>
  (yearsData.value ?? []).map((y) => ({ ...y, net: y.income - y.expense })),
);
function pickMonth(m: number) {
  if (m === month.value) return;
  selected.set(year.value, m);
}

// Bulan lalu untuk perbandingan di Ringkasan
const prevYear = computed(() => (month.value === 1 ? year.value - 1 : year.value));
const { data: prevOverview } = useMonthsOverview(prevYear, scopeId);
const prev = computed(() => {
  const m = month.value === 1 ? 12 : month.value - 1;
  const row = prevOverview.value?.find((r) => r.month === m);
  return row ? { income: row.income, expense: row.expense } : null;
});

// ---------- catat di tanggal tertentu ----------
function addOn(key: string) {
  if (!canEdit.value) return;
  // Jam sekarang di tanggal itu, supaya urutan dalam hari tetap wajar
  const now = jakartaParts(new Date());
  const pad = (n: number) => String(n).padStart(2, '0');
  const occurredAt =
    key === todayKey
      ? null
      : new Date(`${key}T${pad(now.hour)}:${pad(now.minute)}:00+07:00`).toISOString();
  editor.create({
    type: 'expense',
    amount: 0,
    accountId: null,
    toAccountId: null,
    categoryId: null,
    note: '',
    occurredAt,
  });
}

// ---------- kalender: lembar hari ----------
const sheetDay = ref(todayKey);
const sheetOpen = ref(false);
// Layar lebar menampilkan hari terpilih di samping kalender, jadi harus ada di bulan ini
watch(
  periodKeys,
  (keys) => {
    if (!keys.includes(sheetDay.value))
      sheetDay.value = keys.includes(todayKey) ? todayKey : keys[0]!;
  },
  { immediate: true },
);
const sheetItems = computed(() => days.value.find((d) => d.key === sheetDay.value)?.items ?? []);
const sheetSums = computed(() => sums.value[sheetDay.value] ?? { income: 0, expense: 0 });
function openDay(key: string) {
  sheetDay.value = key;
  sheetOpen.value = !md.value;
}
function addFromSheet() {
  sheetOpen.value = false;
  addOn(sheetDay.value);
}
function openFromSheet(t: Transaction) {
  sheetOpen.value = false;
  editor.edit(t);
}

// ---------- pilih banyak: tahan baris ----------
function startSelect(t: Transaction) {
  if (!canEdit.value) return;
  selection.selecting.value = true;
  if (!selection.has(t.id)) selection.toggle(t.id);
}
function tapRow(t: Transaction) {
  if (selection.selecting.value) selection.toggle(t.id);
  else editor.edit(t);
}

// ---------- sorotan transaksi baru ----------
const rows = ref<Record<string, InstanceType<typeof TxRow> | null>>({});
watch([highlight, list], ([id]) => {
  if (!id || !rows.value[id]) return;
  nextTick(() => {
    rows.value[id]?.flash();
    highlight.value = null;
  });
});
</script>

<template>
  <div class="page-bleed">
    <TxHead
      v-model:view="view"
      :views="VIEWS"
      :label="selected.label.value"
      :long-label="selected.longLabel.value"
      :hint="rangeHint"
      :can-next="selected.canNext.value"
      :budget="budget"
      :pace="pace"
      :income="summary.income"
      :expense="summary.expense"
      :net="summary.net"
      :scope="totalViews.length ? (scope?.name ?? null) : undefined"
      :filtered="!!filter.applied.value"
      :can-edit="canEdit"
      :budget-path="`/stats/budget?${slotQuery(budgetSlot)}`"
      @prev="selected.shift(-1)"
      @next="selected.shift(1)"
      @pick="pickerOpen = true"
      @scope="scopeOpen = true"
    />

    <!-- Total akun terpilih: ringkas dan bisa dilepas -->
    <div v-if="scope" class="flex items-center gap-2 bg-fill px-[18px] py-2.5 text-label md:px-9">
      <Sigma class="size-4 shrink-0" stroke-width="2.6" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate">{{ scope.name }} · {{ formatPlain(scope.sum) }}</span>
      <button type="button" class="font-semibold" @click="pickScope(null)">Semua akun</button>
    </div>

    <!-- Filter aktif: ringkas dan bisa dihapus -->
    <div
      v-if="filter.applied.value"
      class="flex items-center gap-2 bg-fill px-[18px] py-2.5 text-label md:px-9"
    >
      <ListFilter class="size-4 shrink-0" aria-hidden="true" />
      <span class="flex-1">Filter aktif: {{ list.length }} transaksi</span>
      <button type="button" class="font-semibold" @click="filter.applied.value = null">
        Hapus
      </button>
    </div>

    <MonthSwipe
      :month-key="swipeKey"
      :prev-label="selected.neighborLabel(-1)"
      :next-label="selected.neighborLabel(1)"
      :can-next="selected.canNext.value"
      :loading="switching"
      :disabled="selection.selecting.value"
      class="min-h-[60dvh]"
      @shift="selected.shift"
    >
      <PendingRecurring />

      <EmptyCard v-if="error" title="Transaksi gagal dimuat" :description="error.message" />
      <EmptyCard v-else-if="isPending && !txs" title="Memuat transaksi…" />

      <!-- Harian -->
      <template v-else-if="view === 'daily'">
        <EmptyCard
          v-if="!list.length"
          title="Belum ada transaksi"
          :description="`Ketuk + atau tanggal untuk mencatat di ${MONTHS_LONG[month - 1]}.`"
        >
          <IosButton v-if="canEdit" variant="soft" @click="addOn(todayKey)"
            >Catat transaksi</IosButton
          >
        </EmptyCard>
        <DayGroup
          v-for="d in days"
          :key="d.key"
          :day-key="d.key"
          :income="d.income"
          :expense="d.expense"
          :month="monthStartDay > 1"
          :addable="canEdit && !selection.selecting.value"
          @add="addOn(d.key)"
        >
          <TxRow
            v-for="t in d.items"
            :id="t.id"
            :key="t.id"
            :ref="(el) => (rows[t.id] = el as InstanceType<typeof TxRow> | null)"
            v-bind="rowView(t)"
            :selectable="canEdit"
            :selecting="selection.selecting.value"
            :selected="selection.has(t.id)"
            @open="tapRow(t)"
            @longpress="startSelect(t)"
          />
        </DayGroup>
        <BulkTxBar v-if="selection.selecting.value" :list="list" />
      </template>

      <!-- Kalender -->
      <SplitPane v-else-if="view === 'calendar'" left="minmax(0, 1fr)" right="340px" from="lg">
        <TxCalendar
          class="md:-mx-[18px]"
          :days="periodKeys"
          :sums="sums"
          :today="todayKey"
          :selected="md ? sheetDay : undefined"
          @pick="openDay"
        />
        <template v-if="md" #side>
          <DayPanel
            :day-key="sheetDay"
            :items="sheetItems"
            :sums="sheetSums"
            :can-add="canEdit"
            @add="addOn(sheetDay)"
            @open="editor.edit"
          />
        </template>
      </SplitPane>

      <!-- Mingguan -->
      <SplitPane v-else-if="view === 'weekly'" left="52%">
        <FlowRow
          v-for="w in weeks"
          :key="w.from"
          class="min-h-[78px]"
          :title="weekLabel(w)"
          :sub="weekSub(w)"
          :income="w.income"
          :expense="w.expense"
          :on="md ? w === weekOpen : w.current"
          :round="md"
          :aria-pressed="md ? w === weekOpen : undefined"
          @click="pickWeek(w)"
        />
        <template v-if="md && weekOpen" #side>
          <SectionHeader :label="weekLabel(weekOpen)" :aside="formatPlain(weekOpen.expense)" />
          <FlowRow
            v-for="d in weekDays"
            :key="d.key"
            small
            class="min-h-[58px]"
            :title="`${d.weekdayLong} ${d.num}`"
            :sunday="d.sunday"
            :income="d.income"
            :expense="d.expense"
            @click="openDaily(d.key)"
          />
        </template>
      </SplitPane>

      <!-- Bulanan: bulan terpilih terbuka per minggu; di bawahnya jumlah per tahun -->
      <template v-else-if="view === 'monthly'">
        <EmptyCard
          v-if="!months.length"
          title="Belum ada transaksi"
          :description="`Belum ada catatan di tahun ${year}.`"
        />
        <SplitPane v-else left="52%">
          <template v-for="m in months" :key="m.month">
            <FlowRow
              class="min-h-[66px] md:min-h-[78px]"
              :title="MONTHS_LONG[m.month - 1]!"
              :sub="periodRangeLabel(year, m.month, monthStartDay) || `${m.tx_count} transaksi`"
              :income="m.income"
              :expense="m.expense"
              :on="md && m.month === month"
              round
              :aria-expanded="md ? undefined : m.month === month"
              :aria-pressed="md ? m.month === month : undefined"
              @click="pickMonth(m.month)"
            />
            <div v-if="!md && m.month === month" class="border-b border-sep px-3 pb-3">
              <div class="overflow-hidden rounded-[18px] bg-fill py-[3px]">
                <button
                  v-for="w in weeks"
                  :key="w.from"
                  type="button"
                  class="week-row flex min-h-[42px] w-full items-center justify-between gap-3 px-3.5 py-1 text-row"
                  @click="openWeek(w)"
                >
                  <span class="font-semibold">{{ weekLabel(w) }}</span>
                  <span class="flex flex-wrap justify-end gap-x-3 font-bold">
                    <span v-if="w.income" class="text-inc">+{{ formatPlain(w.income) }}</span>
                    <span>{{ formatPlain(w.expense) }}</span>
                  </span>
                </button>
              </div>
            </div>
          </template>
          <div v-if="years.length > 1" class="mt-2 border-t border-sep pb-2">
            <SectionHeader label="Per tahun" />
            <FlowRow
              v-for="y in years"
              :key="y.year"
              small
              class="min-h-[58px]"
              :title="String(y.year)"
              :income="y.income"
              :expense="y.expense"
              :on="md && y.year === year"
              round
              @click="
                selected.set(
                  y.year,
                  y.year === selected.current.value.year ? selected.current.value.month : 12,
                )
              "
            />
          </div>
          <template v-if="md" #side>
            <SectionHeader
              :label="`${MONTHS_LONG[month - 1]} per minggu`"
              :aside="formatPlain(summary.expense)"
            />
            <FlowRow
              v-for="w in weeks"
              :key="w.from"
              small
              class="min-h-[66px]"
              :title="weekLabel(w)"
              :income="w.income"
              :expense="w.expense"
              @click="openWeek(w)"
            />
          </template>
        </SplitPane>
      </template>

      <!-- Ringkasan -->
      <MonthSummary v-else :year="year" :month="month" :list="list" :prev="prev" />
    </MonthSwipe>

    <IosSheet v-model:open="scopeOpen" title="Tampilkan akun">
      <button
        v-for="opt in [
          { id: null, name: 'Semua akun', caption: 'Bawaan', sum: null },
          ...totalViews.map((t) => ({
            id: t.id,
            name: t.name,
            caption: `${t.accounts.length} akun`,
            sum: t.sum,
          })),
        ]"
        :key="opt.id ?? 'all'"
        type="button"
        :aria-pressed="(scope?.id ?? null) === opt.id"
        class="flex min-h-[54px] w-full items-center gap-3 border-b border-sep px-1 py-1.5 text-left last:border-0 active:bg-fill-press"
        @click="pickScope(opt.id)"
      >
        <ToneIcon :icon="opt.id ? Sigma : Layers" size="sm" />
        <span class="flex min-w-0 flex-1 flex-col">
          <b class="truncate text-bar font-semibold leading-snug">{{ opt.name }}</b>
          <small class="text-label leading-snug text-muted-foreground">{{ opt.caption }}</small>
        </span>
        <span v-if="opt.sum !== null" class="shrink-0 text-bar font-bold">{{
          formatPlain(opt.sum)
        }}</span>
        <Check
          :class="['size-5 shrink-0', (scope?.id ?? null) !== opt.id && 'invisible']"
          stroke-width="3"
          aria-hidden="true"
        />
      </button>
    </IosSheet>
    <MonthPickerSheet
      v-model:open="pickerOpen"
      :year="year"
      :month="month"
      :current="selected.current.value"
      :max-index="selected.maxIndex.value"
      @pick="selected.set"
    />
    <DaySheet
      v-model:open="sheetOpen"
      :day-key="sheetDay"
      :items="sheetItems"
      :sums="sheetSums"
      :can-add="canEdit"
      @add="addFromSheet"
      @open="openFromSheet"
    />
  </div>
</template>

<style scoped>
.week-row + .week-row {
  border-top: 1px solid var(--sep);
}
</style>
