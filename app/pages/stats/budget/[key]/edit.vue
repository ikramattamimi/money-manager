<script setup lang="ts">
import { PiggyBank } from '@lucide/vue';
import Toaster from '@/components/base/Toaster.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import Dock from '@/components/ios/Dock.vue';
import IosAlert from '@/components/ios/IosAlert.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import IosSwitch from '@/components/ios/IosSwitch.vue';
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import SummaryStrip from '@/components/ios/SummaryStrip.vue';
import Keypad from '@/components/money/Keypad.vue';
import {
  BUDGET_WORDS,
  shiftSlot,
  slotBounds,
  slotOn,
  type BudgetSlot,
} from '@/features/budgets/period';
import { useBudgetSlot } from '@/features/budgets/useBudgetSlot';
import { useBudgetMutations, useBudgetStatus } from '@/features/budgets/useBudgets';
import { useCategories } from '@/features/categories/useCategories';
import {
  evaluate,
  expressionLabel,
  fromAmount,
  hasOperator,
  keyFromKeyboard,
  press,
  type CalcKey,
} from '@/features/transactions/calculator';
import { formatRupiah } from '@/lib/format';

// Isi nominal budget (mockup budget-amount + budget-detail): halaman penuh
// dengan papan angka berkalkulator. Terpakai dan sisa periode ini di atas.
// /stats/budget/total/edit atau /stats/budget/<id kategori>/edit,
// ?period=weekly&start=2026-12-21. Nominal baru berlaku mulai periode itu;
// hapus = semua periode sejenis (dialog).
definePageMeta({ layout: false });
if (useBreakpoint().md.value) setPageLayout('app');

const route = useRoute();
const { slot, current, monthStartDay } = useBudgetSlot();
const words = computed(() => BUDGET_WORDS[slot.value.period]);

// Periode efektif: bawaan periode yang dilihat, bisa dimundurkan. Nominal baru
// berlaku dari periode itu dan seterusnya.
const selectedMonth = useSelectedMonth();
const startSlot = ref<BudgetSlot>({ ...slot.value });
const startYear = computed(() => Number(startSlot.value.start.slice(0, 4)));
const startMonth = computed(() => Number(startSlot.value.start.slice(5, 7)));
const startOpen = ref(false);
const startIndex = (y: number, m: number) => y * 12 + (m - 1);
const startMaxIndex = computed(() =>
  Math.max(selectedMonth.maxIndex.value, startIndex(startYear.value, startMonth.value)),
);
function pickStart(start: string) {
  if (!start) return;
  startSlot.value = { period: slot.value.period, start };
  startOpen.value = false;
}
/** Minggu: tanggal mana saja, paling jauh Minggu di pekan depan */
const weekMax = computed(() => {
  const d = new Date(`${shiftSlot(current.value, 1).start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
});
function pickStartWeek(date: string) {
  if (date) pickStart(slotOn('weekly', date).start);
}
/** Tahun depan sampai 10 tahun lalu */
const startYears = computed(() => {
  const next = Number(current.value.start.slice(0, 4)) + 1;
  return Array.from({ length: 12 }, (_, i) => next - i);
});
const { query, views } = useBudgetStatus(slot);
const categories = useCategories();
const mutations = useBudgetMutations();
const toast = useToast();
const alert = useAlert();
const { closePage } = useFormPage();
const back = () => closePage('/stats/budget');

const key = computed(() => String(route.params.key));
const categoryId = computed(() => (key.value === 'total' ? null : key.value));
const budget = computed(
  () => views.value.find((v) => (v.category_id ?? 'total') === key.value) ?? null,
);
const title = computed(() =>
  categoryId.value ? categories.label(categoryId.value, true) || 'Budget' : 'Semua pengeluaran',
);
const style = computed(() =>
  categoryId.value
    ? categories.style(categoryId.value)
    : { icon: PiggyBank, tone: 'primary' as const },
);
useHead({ title: () => `Budget ${title.value} · Money Manager` });

const tokens = ref<string[]>([]);
const carryOver = ref(false);
const keypad = ref(true);
let loaded = false;
watch(
  () => query.isPending.value || query.isPlaceholderData.value,
  (pending) => {
    if (pending || loaded) return;
    loaded = true;
    tokens.value = fromAmount(budget.value?.amount ?? 0);
    carryOver.value = budget.value?.carry_over ?? false;
    keypad.value = !budget.value;
  },
  { immediate: true },
);
const amount = computed(() => evaluate(tokens.value));
const expr = computed(() => expressionLabel(tokens.value));

function onKey(k: CalcKey) {
  if (k === '=' && !hasOperator(tokens.value)) {
    keypad.value = false;
    return;
  }
  tokens.value = press(tokens.value, k);
}
function onKeydown(event: KeyboardEvent) {
  if (!keypad.value || event.metaKey || event.ctrlKey) return;
  const k = event.key === 'Enter' ? '=' : keyFromKeyboard(event.key);
  if (!k) return;
  event.preventDefault();
  onKey(k);
}
onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

const startLabel = computed(() => slotBounds(startSlot.value, monthStartDay.value).label);

function save() {
  if (amount.value <= 0) return;
  mutations.set.mutate(
    {
      categoryId: categoryId.value,
      amount: amount.value,
      carryOver: carryOver.value,
      slot: startSlot.value,
    },
    { onSuccess: () => toast.show(`Budget ${title.value} disimpan`) },
  );
  back();
}

async function remove() {
  const ok = await alert.confirm({
    title: `Hapus budget ${words.value.adj} ${title.value}?`,
    body: `Budget ini dihapus di semua ${words.value.unit}. Budget jenis lain dan transaksinya tidak ikut terhapus.`,
    okLabel: 'Hapus',
    danger: true,
  });
  if (!ok) return;
  mutations.remove.mutate(
    { period: slot.value.period, categoryId: categoryId.value },
    {
      onSuccess: () => toast.show(`Budget ${title.value} dihapus`),
    },
  );
  back();
}
</script>

<template>
  <div data-page-stage class="flex min-h-dvh flex-col bg-background">
    <header
      class="sticky top-0 z-30 bg-card pt-[env(safe-area-inset-top,0px)] shadow-[0_0.5px_0_var(--sep)]"
    >
      <div class="grid h-11 grid-cols-[1fr_auto_1fr] items-center px-1">
        <button
          type="button"
          class="h-11 justify-self-start px-3 text-bar text-primary-accent active:opacity-50"
          @click="back"
        >
          Batal
        </button>
        <h1
          class="m-0 flex items-center gap-1.5 truncate text-bar font-semibold tracking-[-0.02em]"
        >
          <ToneIcon :icon="style.icon" :tone="style.tone" size="xs" />{{ title }}
        </h1>
        <span />
      </div>
    </header>

    <SummaryStrip
      v-if="budget"
      :items="[
        { label: 'Budget', value: formatRupiah(budget.limit) },
        { label: 'Terpakai', value: formatRupiah(budget.spent), tone: 'exp' },
        {
          label: 'Sisa',
          value: formatRupiah(budget.remaining),
          tone: budget.remaining < 0 ? 'exp' : undefined,
        },
      ]"
    />

    <main :class="['mx-auto w-full max-w-[560px] flex-1', keypad && 'pb-[360px]']">
      <button
        type="button"
        :aria-expanded="keypad"
        class="flex w-full flex-col items-center gap-1 bg-card px-5 pb-4 pt-6"
        @click="keypad = true"
      >
        <span class="text-note text-muted-foreground"
          >Batas per {{ words.unit }} mulai {{ startLabel }}</span
        >
        <span class="min-h-[17px] text-note text-muted-foreground">{{ keypad ? expr : '' }}</span>
        <span class="flex items-center text-[32px] font-bold tracking-[-0.03em]">
          {{ formatRupiah(amount) }}
          <span v-if="keypad" class="budget-caret" aria-hidden="true" />
        </span>
      </button>

      <div class="mx-4 mt-3.5 overflow-hidden rounded-group bg-card">
        <button
          type="button"
          class="flex min-h-12 w-full items-center gap-3 py-2 pl-4 pr-3.5 text-left active:bg-fill-press"
          @click="startOpen = true"
        >
          <span class="flex min-w-0 flex-1 flex-col">
            <b class="text-label font-medium">Berlaku mulai</b>
            <span class="text-note text-muted-foreground"
              >{{ words.Unit }} sebelum ini tetap memakai nominal lama</span
            >
          </span>
          <span class="shrink-0 text-row font-medium text-primary-accent">{{ startLabel }}</span>
        </button>
        <div class="flex min-h-12 items-center gap-3 py-2 pl-4 pr-3.5">
          <span class="flex min-w-0 flex-1 flex-col">
            <b class="text-label font-medium">Bawa sisa ke {{ words.unit }} berikutnya</b>
            <span class="text-note text-muted-foreground"
              >Sisa {{ words.unit }} lalu ditambahkan ke batas {{ words.unit }} ini</span
            >
          </span>
          <IosSwitch v-model="carryOver" :label="`Bawa sisa ke ${words.unit} berikutnya`" />
        </div>
      </div>

      <div v-if="!keypad" class="flex flex-col gap-2.5 px-4 pt-[18px]">
        <IosButton block :disabled="amount <= 0" @click="save">Simpan</IosButton>
        <IosButton v-if="budget" block variant="red" @click="remove">Hapus budget</IosButton>
      </div>
      <p class="mx-8 mt-3 text-note text-muted-foreground">
        Berlaku mulai {{ startLabel }}; {{ words.unit }} sebelumnya tetap memakai nominal lama.
      </p>
    </main>

    <Dock
      v-if="keypad"
      title="Nominal"
      hint="+ − × ÷ bisa dipakai untuk menghitung"
      @close="keypad = false"
    >
      <Keypad :has-operator="hasOperator(tokens)" @press="onKey" />
    </Dock>
    <MonthPickerSheet
      v-if="slot.period === 'monthly'"
      v-model:open="startOpen"
      :year="startYear"
      :month="startMonth"
      :current="selectedMonth.current.value"
      :max-index="startMaxIndex"
      @pick="(y, m) => pickStart(`${y}-${String(m).padStart(2, '0')}-01`)"
    />
    <IosSheet v-else v-model:open="startOpen" :title="`Berlaku mulai ${words.unit}`">
      <label
        v-if="slot.period === 'weekly'"
        class="flex flex-col gap-1 text-note text-muted-foreground"
      >
        Tanggal mana saja di minggu itu
        <input
          :value="startSlot.start"
          type="date"
          class="field-input"
          :max="weekMax"
          @change="pickStartWeek(($event.target as HTMLInputElement).value)"
        />
      </label>
      <div v-else class="grid grid-cols-4 gap-2">
        <button
          v-for="y in startYears"
          :key="y"
          type="button"
          :aria-pressed="startYear === y"
          :class="[
            'h-12 rounded-xl text-label font-semibold active:opacity-60',
            startYear === y ? 'bg-primary text-primary-foreground' : 'bg-fill',
          ]"
          @click="pickStart(`${y}-01-01`)"
        >
          {{ y }}
        </button>
      </div>
    </IosSheet>
    <Toaster />
    <IosAlert />
  </div>
</template>

<style scoped>
.budget-caret {
  display: inline-block;
  width: 2px;
  height: 30px;
  margin-left: 3px;
  border-radius: 2px;
  background: var(--primary-accent);
  animation: budget-blink 1.1s steps(1) infinite;
}
@keyframes budget-blink {
  50% {
    opacity: 0;
  }
}
</style>
