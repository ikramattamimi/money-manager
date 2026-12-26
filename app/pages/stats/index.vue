<script setup lang="ts">
import { CalendarDays, Check, ChevronRight } from '@lucide/vue';
import Donut from '@/components/charts/Donut.vue';
import TrendBars from '@/components/charts/TrendBars.vue';
import CatMark from '@/components/data/CatMark.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import MonthNav from '@/components/ios/MonthNav.vue';
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import Segmented from '@/components/ios/Segmented.vue';
import SubTabs from '@/components/ios/SubTabs.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
import BudgetOverview from '@/components/money/BudgetOverview.vue';
import AccountNet from '@/components/money/AccountNet.vue';
import InsightCard from '@/components/money/InsightCard.vue';
import { slotOfStats } from '@/features/budgets/period';
import { useCategories } from '@/features/categories/useCategories';
import { hasNext, shiftPeriod, todayWib, type PeriodKind } from '@/features/stats/period';
import {
  useBreakdown,
  useNoteBreakdown,
  useStatsPeriod,
  useTrend,
} from '@/features/stats/useStats';
import { formatPlain } from '@/lib/format';
import { MONTHS_LONG, MONTHS_SHORT, periodOf, periodStartDate } from '@/lib/time';

// Tab Statistik: bar ‹ periode › + jenis periode, sub-tab Statistik · Budget ·
// Catatan. Statistik: tiga jumlah sekaligus pemilih isi, donat di dalam kaca
// pembesar, daftar kategori → rincian; Selisih = daftar selisih per akun.
// Layar mendatar: donat di kiri, daftar di kanan.
// Geser isi = periode berikutnya/sebelumnya. Agregasi di database (RPC).
definePageMeta({ layout: 'app' });
useHead({ title: 'Statistik' });

const { period, bounds, monthStartDay } = useStatsPeriod();
const { md } = useBreakpoint();
const categories = useCategories();

// Ketuk ulang tab Statistik (seperti Transaksi) = kembali ke bulan ini, dari
// jenis periode apa pun (minggu, tahun, rentang) atau bulan lain
const retap = useState('nav:retap:stats', () => 0);
watch(retap, () => {
  period.value = { kind: 'month', anchor: todayWib() };
});
const kind = useState<'expense' | 'income'>('stats:kind', () => 'expense');
// Selisih dipilih: daftar akun menggantikan seluruh isi. Terpisah dari `kind`
// supaya sub-tab Catatan tetap Pemasukan/Pengeluaran.
const showNet = useState('stats:net', () => false);
function pickType(value: 'expense' | 'income') {
  kind.value = value;
  showNet.value = false;
}
const SUBS = [
  { value: 'stats', label: 'Statistik' },
  { value: 'budget', label: 'Budget' },
  { value: 'note', label: 'Catatan' },
] as const;
const sub = useState<(typeof SUBS)[number]['value']>('stats:sub', () => 'stats');

// ---------- periode ----------
// Tab Budget boleh maju satu periode ke depan (budget berlaku terus, datanya kosong);
// tab lain berhenti di periode berjalan. Periode ke depan boleh dilihat selama
// periode sebelumnya sudah dimulai.
const canNext = computed(() =>
  sub.value === 'budget'
    ? hasNext(shiftPeriod(period.value, -1, monthStartDay.value), new Date(), monthStartDay.value)
    : hasNext(period.value, new Date(), monthStartDay.value),
);
const shift = (delta: number) =>
  (period.value = shiftPeriod(period.value, delta, monthStartDay.value));
const neighbor = (delta: number) => {
  const p = shiftPeriod(period.value, delta, monthStartDay.value);
  const label = (p.kind === 'month' ? MONTHS_SHORT[Number(p.anchor.slice(5, 7)) - 1] : '') ?? '';
  return p.kind === 'month'
    ? label
    : p.kind === 'year'
      ? p.anchor.slice(0, 4)
      : delta < 0
        ? 'Sebelumnya'
        : 'Berikutnya';
};
const swipeKey = computed(() => `${period.value.kind}:${bounds.value.from}`);

const KINDS: { value: PeriodKind; label: string; hint: string }[] = [
  { value: 'week', label: 'Mingguan', hint: 'Senin sampai Minggu' },
  { value: 'month', label: 'Bulanan', hint: 'Mengikuti awal bulan buku ini' },
  { value: 'year', label: 'Tahunan', hint: 'Januari sampai Desember' },
  { value: 'range', label: 'Rentang', hint: 'Pilih tanggalnya sendiri' },
];
const currentKind = computed(() => KINDS.find((k) => k.value === period.value.kind)!);
/** Bulan disingkat seperti bar Transaksi ("Nov 2026"); jenis lain apa adanya */
const headerLabel = computed(() => {
  const label = bounds.value.label;
  if (period.value.kind !== 'month') return label;
  const i = MONTHS_LONG.findIndex((m) => label.startsWith(m));
  return i < 0 ? label : label.replace(MONTHS_LONG[i]!, MONTHS_SHORT[i]!);
});
const periodOpen = ref(false);
const rangeFrom = ref(period.value.from ?? `${todayWib().slice(0, 8)}01`);
const rangeTo = ref(period.value.to ?? todayWib());
function pickKind(k: PeriodKind) {
  const today = todayWib();
  if (k === 'range') {
    period.value = { kind: 'range', anchor: today, from: rangeFrom.value, to: rangeTo.value };
    return;
  }
  period.value = { kind: k, anchor: period.value.kind === 'range' ? today : period.value.anchor };
  periodOpen.value = false;
}
// Ketuk judul periode = pilih periode tertentu sesuai jenisnya: bulan (grid
// bulan seperti Transaksi), minggu (tanggal mana saja di minggu itu), tahun
// (daftar tahun). Rentang memakai lembar jenis periode yang punya Dari/Sampai.
const monthPickOpen = ref(false);
const weekPickOpen = ref(false);
const yearPickOpen = ref(false);
const currentMonth = computed(() => periodOf(todayWib(), monthStartDay.value));
const shownMonth = computed(() => periodOf(period.value.anchor, monthStartDay.value));
const weekDate = ref(todayWib());
const YEARS_BACK = 11;
const years = computed(() => {
  const now = Number(todayWib().slice(0, 4));
  return Array.from({ length: YEARS_BACK + 1 }, (_, i) => now - i);
});
function openPicker() {
  const k = period.value.kind;
  if (k === 'month') monthPickOpen.value = true;
  else if (k === 'week') {
    weekDate.value = period.value.anchor;
    weekPickOpen.value = true;
  } else if (k === 'year') yearPickOpen.value = true;
  else periodOpen.value = true;
}
function pickMonth(y: number, m: number) {
  period.value = { kind: 'month', anchor: periodStartDate(y, m, monthStartDay.value) };
}
function pickWeek(date: string) {
  if (!date) return;
  period.value = { kind: 'week', anchor: date };
  weekPickOpen.value = false;
}
function pickYear(y: number) {
  period.value = { kind: 'year', anchor: `${y}-01-01` };
  yearPickOpen.value = false;
}

watch([rangeFrom, rangeTo], ([from, to]) => {
  if (period.value.kind === 'range' && from && to)
    period.value = { kind: 'range', anchor: to, from, to: to >= from ? to : from };
});

// ---------- Statistik ----------
const { query, slices, total } = useBreakdown(kind);
const income = useBreakdown(ref('income'));
const expense = useBreakdown(ref('expense'));
const net = computed(() => income.total.value - expense.total.value);
const percent = (v: number) => (total.value ? Math.round((v / total.value) * 100) : 0);
/** Tiga jumlah di atas: Pemasukan dan Pengeluaran memilih isi donat, Selisih per akun */
const totals = computed(() => [
  {
    key: 'income' as const,
    label: 'Pemasukan',
    value: income.total.value,
    tone: 'text-inc',
    on: !showNet.value && kind.value === 'income',
  },
  {
    key: 'expense' as const,
    label: 'Pengeluaran',
    value: expense.total.value,
    tone: '',
    on: !showNet.value && kind.value === 'expense',
  },
  { key: 'net' as const, label: 'Selisih', value: net.value, tone: '', on: showNet.value },
]);
const pickTotal = (key: 'income' | 'expense' | 'net') =>
  key === 'net' ? (showNet.value = true) : pickType(key);
/** Nominal panjang (12 huruf lebih) turun ukuran supaya tiga kolom tetap muat di HP */
const totalSize = computed(() => {
  const longest = Math.max(...totals.value.map((t) => formatPlain(t.value).length));
  return longest > 14 ? 'text-note' : longest > 11 ? 'text-body' : 'text-bar';
});
/** Rincian kategori; "none" = transaksi tanpa kategori */
function openCategory(id: string) {
  navigateTo({ path: `/stats/category/${id}`, query: { type: kind.value } });
}

const trend = useTrend(6);
const points = computed(() =>
  (trend.data.value ?? []).map((r) => ({
    key: `${r.year}-${r.month}`,
    label: MONTHS_SHORT[r.month - 1]!,
    income: r.income,
    expense: r.expense,
  })),
);

// ---------- Catatan ----------
const SORTS = [
  { value: 'amount', label: 'Nominal' },
  { value: 'count', label: 'Jumlah' },
  { value: 'name', label: 'Nama' },
] as const;
const noteSort = ref<(typeof SORTS)[number]['value']>('amount');
const notes = useNoteBreakdown(
  kind,
  computed(() => sub.value === 'note'),
);
const noteRows = computed(() => {
  const list = (notes.data.value ?? []).slice();
  if (noteSort.value === 'count') list.sort((a, b) => b.tx_count - a.tx_count || b.total - a.total);
  if (noteSort.value === 'name') list.sort((a, b) => a.note.localeCompare(b.note, 'id'));
  return list;
});
</script>

<template>
  <div class="page-bleed">
    <NavBar title="Statistik">
      <template #center>
        <MonthNav
          large
          class="md:-ml-1.5 md:flex-none"
          :label="headerLabel"
          :long-label="bounds.label"
          :hint="bounds.range"
          :can-next="canNext"
          unit="Periode"
          @prev="shift(-1)"
          @next="shift(1)"
          @pick="openPicker"
        />
      </template>
      <template #right>
        <IconButton
          :label="`Jenis periode: ${currentKind.label}`"
          aria-haspopup="dialog"
          @click="periodOpen = true"
        >
          <CalendarDays aria-hidden="true" />
        </IconButton>
      </template>
      <template #tabs>
        <SubTabs v-model="sub" :options="SUBS" label="Jenis statistik" class="lg:w-[350px]" />
      </template>
      <!-- Ikut menempel bersama bar; ketiganya sekaligus pemilih isi -->
      <div
        v-if="sub === 'stats'"
        class="grid grid-cols-3 px-3 pt-2 md:flex md:gap-10 md:px-9"
        role="group"
        aria-label="Jenis"
      >
        <button
          v-for="t in totals"
          :key="t.key"
          type="button"
          :aria-pressed="t.on"
          class="flex min-w-0 flex-col items-center border-b-[3px] border-transparent px-1 pb-[3px] active:opacity-60 aria-pressed:border-foreground md:items-start md:pb-1.5"
          @click="pickTotal(t.key)"
        >
          <small class="text-meta text-muted-foreground md:text-body">{{ t.label }}</small>
          <b
            :class="[
              'whitespace-nowrap font-bold leading-snug tracking-[-0.01em] md:text-2xl',
              totalSize,
              t.tone,
            ]"
            >{{ formatPlain(t.value) }}</b
          >
        </button>
      </div>
    </NavBar>

    <MonthSwipe
      :month-key="swipeKey"
      :prev-label="neighbor(-1)"
      :next-label="neighbor(1)"
      :can-next="canNext"
      class="min-h-[60dvh]"
      @shift="shift"
    >
      <!-- Statistik -->
      <template v-if="sub === 'stats'">
        <AccountNet v-if="showNet" class="mt-3 md:px-[18px]" />
        <EmptyCard
          v-else-if="!query.isPending.value && !slices.length"
          :title="kind === 'expense' ? 'Belum ada pengeluaran' : 'Belum ada pemasukan'"
          :description="`Tidak ada transaksi di ${bounds.label}.`"
        />
        <div
          v-else
          :class="[
            'transition-opacity duration-200 lg:grid lg:grid-cols-[minmax(0,52%)_minmax(0,1fr)] lg:items-center lg:pb-8 lg:pt-6',
            query.isPlaceholderData.value && 'opacity-60',
          ]"
        >
          <Donut
            class="mx-auto mb-4 mt-4 w-[268px] max-lg:-left-3 md:mb-6 md:mt-7 md:w-[420px] lg:my-0 lg:w-[min(436px,86%)]"
            :slices="
              slices.map((s) => ({
                key: s.id,
                value: s.value,
                tone: s.tone,
                name: s.label,
                display: formatPlain(s.value),
              }))
            "
            :label="`${kind === 'expense' ? 'Pengeluaran' : 'Pemasukan'} per kategori, total ${formatPlain(total)}`"
          />
          <div class="border-t border-sep md:mx-[18px] lg:ml-0 lg:mr-6">
            <button
              v-for="s in slices"
              :key="s.id"
              type="button"
              class="slice flex min-h-[52px] w-full items-center gap-3 pl-[18px] pr-3 text-left active:bg-fill-press md:min-h-[68px] md:gap-3.5 lg:min-h-[78px]"
              @click="openCategory(s.id)"
            >
              <CatMark v-bind="categories.mark(s.id)" ring :size="md ? 34 : 28" />
              <span class="min-w-0 flex-1">
                <b class="block truncate text-bar font-semibold leading-snug md:text-lg">{{
                  s.label
                }}</b>
                <small class="hidden text-label leading-snug text-muted-foreground md:block"
                  >{{ s.count }} transaksi</small
                >
              </span>
              <span class="shrink-0 text-body text-muted-foreground md:text-row"
                >{{ percent(s.value) }}%</span
              >
              <b
                class="min-w-[82px] shrink-0 text-right text-lg font-bold tracking-[-0.01em] md:min-w-[100px] md:text-xl"
                >{{ formatPlain(s.value) }}</b
              >
              <ChevronRight
                class="size-[18px] shrink-0 text-muted-foreground"
                stroke-width="2.4"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <SplitPane v-if="!showNet" left="50%">
          <InsightCard />
          <template #side>
            <GroupedList
              label="6 bulan terakhir"
              :aside="`sampai ${MONTHS_SHORT[bounds.endMonth - 1]} ${bounds.endYear}`"
            >
              <TrendBars
                class="px-[18px] pb-3.5 pt-2"
                :points="points"
                label="Pemasukan dan pengeluaran 6 bulan terakhir"
              />
            </GroupedList>
          </template>
        </SplitPane>
      </template>

      <!-- Budget -->
      <BudgetOverview
        v-else-if="sub === 'budget'"
        :budget-slot="slotOfStats(period, monthStartDay)"
        :expense-total="period.kind === 'range' ? null : expense.total.value"
      />

      <!-- Catatan -->
      <div v-else class="md:px-[18px]">
        <div class="px-[18px] pt-3 md:max-w-[400px]">
          <Segmented
            v-model="kind"
            :options="[
              { value: 'income', label: 'Pemasukan' },
              { value: 'expense', label: 'Pengeluaran' },
            ]"
            label="Jenis"
          />
        </div>
        <div
          class="flex items-center gap-1 px-[18px] pb-1 pt-1.5 text-body text-muted-foreground"
          role="group"
          aria-label="Urutkan"
        >
          Urutkan
          <button
            v-for="o in SORTS"
            :key="o.value"
            type="button"
            :aria-pressed="noteSort === o.value"
            class="h-11 px-[9px] font-medium active:opacity-60 aria-pressed:font-extrabold aria-pressed:text-foreground"
            @click="noteSort = o.value"
          >
            {{ o.label }}
          </button>
          <span v-if="noteRows.length" class="ml-auto text-label"
            >{{ noteRows.length }} catatan</span
          >
        </div>
        <EmptyCard
          v-if="notes.error.value"
          title="Statistik catatan belum tersedia"
          :description="notes.error.value.message"
        />
        <EmptyCard
          v-else-if="!notes.isPending.value && !noteRows.length"
          title="Belum ada catatan"
          :description="`Tidak ada transaksi bercatatan di ${bounds.label}.`"
        />
        <div v-else class="border-t border-sep pb-4">
          <GroupRow
            v-for="n in noteRows"
            :key="n.note"
            class="min-h-[60px]!"
            :title="n.note"
            :subtitle="`${n.tx_count} transaksi`"
            :value="`${kind === 'income' ? '+' : ''}${formatPlain(n.total)}`"
            :value-tone="kind === 'expense' ? 'exp' : 'inc'"
          />
        </div>
      </div>
    </MonthSwipe>

    <!-- Pilih jenis periode -->
    <IosSheet v-model:open="periodOpen" title="Periode statistik">
      <button
        v-for="k in KINDS"
        :key="k.value"
        type="button"
        :aria-pressed="period.kind === k.value"
        class="period-row flex min-h-[58px] w-full items-center gap-3 px-1 text-left active:bg-fill-press"
        @click="pickKind(k.value)"
      >
        <span class="min-w-0 flex-1">
          <b class="block text-bar font-semibold leading-snug">{{ k.label }}</b>
          <small class="text-label leading-snug text-muted-foreground">{{ k.hint }}</small>
        </span>
        <Check
          v-if="period.kind === k.value"
          class="size-5 shrink-0"
          stroke-width="3"
          aria-hidden="true"
        />
      </button>
      <div v-if="period.kind === 'range'" class="grid grid-cols-2 gap-3 pb-1 pt-3">
        <label class="flex flex-col gap-1 text-note text-muted-foreground">
          Dari
          <input v-model="rangeFrom" type="date" class="field-input" :max="rangeTo" />
        </label>
        <label class="flex flex-col gap-1 text-note text-muted-foreground">
          Sampai
          <input v-model="rangeTo" type="date" class="field-input" :min="rangeFrom" />
        </label>
      </div>
      <template v-if="period.kind === 'range'" #footer>
        <IosButton block @click="periodOpen = false">Selesai</IosButton>
      </template>
    </IosSheet>

    <!-- Pilih periode tertentu (ketuk judul di bar) -->
    <MonthPickerSheet
      v-model:open="monthPickOpen"
      :year="shownMonth.year"
      :month="shownMonth.month"
      :current="currentMonth"
      :max-index="currentMonth.year * 12 + currentMonth.month - 1"
      @pick="pickMonth"
    />
    <IosSheet v-model:open="weekPickOpen" title="Pilih minggu">
      <label class="flex flex-col gap-1 text-note text-muted-foreground">
        Tanggal mana saja di minggu itu
        <input
          :value="weekDate"
          type="date"
          class="field-input"
          :max="todayWib()"
          @change="pickWeek(($event.target as HTMLInputElement).value)"
        />
      </label>
      <template #footer>
        <IosButton block variant="gray" @click="pickWeek(todayWib())"
          >Kembali ke minggu ini</IosButton
        >
      </template>
    </IosSheet>
    <IosSheet v-model:open="yearPickOpen" title="Pilih tahun">
      <div class="grid grid-cols-4 gap-2">
        <button
          v-for="y in years"
          :key="y"
          type="button"
          :aria-pressed="bounds.label === String(y)"
          :class="[
            'year-cell h-12 rounded-xl text-label font-semibold active:scale-95',
            bounds.label === String(y) ? 'bg-foreground text-background' : 'bg-fill',
          ]"
          @click="pickYear(y)"
        >
          {{ y }}
        </button>
      </div>
    </IosSheet>
  </div>
</template>

<style scoped>
.year-cell {
  transition: transform 140ms var(--ease-out);
}
.slice {
  transition: background-color 120ms ease;
}
.slice + .slice,
.period-row + .period-row {
  border-top: 1px solid var(--sep);
}
</style>
