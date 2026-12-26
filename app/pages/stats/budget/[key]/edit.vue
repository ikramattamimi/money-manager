<script setup lang="ts">
import Dock from '@/components/ios/Dock.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import IosSwitch from '@/components/ios/IosSwitch.vue';
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import SummaryStrip from '@/components/ios/SummaryStrip.vue';
import FormPage from '@/components/layout/FormPage.vue';
import Keypad from '@/components/money/Keypad.vue';
import { dailyShare } from '@/features/budgets/pace';
import {
  BUDGET_WORDS,
  shiftSlot,
  slotBounds,
  slotOn,
  type BudgetSlot,
} from '@/features/budgets/period';
import { slotTimeline } from '@/features/budgets/timeline';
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
import { fitText } from '@/lib/fitText';
import { formatPlain } from '@/lib/format';

// Isi nominal budget: halaman form dengan papan angka berkalkulator dan jatah
// hariannya langsung di bawah nominal. Terpakai dan sisa periode ini di atas.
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
useHead({ title: () => `Budget ${title.value}` });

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
const share = computed(() =>
  dailyShare(amount.value, slotTimeline(startSlot.value, monthStartDay.value).days),
);
const root = ref<HTMLElement>();
const width = useElementWidth(root, 354);
const size = computed(() => fitText(formatPlain(amount.value), width.value - 12, 47, 28));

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
  <FormPage :title="title" title-id="budget-title" @back="back">
    <template #action>
      <button
        type="button"
        :disabled="amount <= 0"
        class="h-11 px-[18px] text-bar font-bold active:opacity-50 disabled:opacity-40"
        @click="save"
      >
        Simpan
      </button>
    </template>

    <SummaryStrip
      v-if="budget"
      class="-mx-3.5 -mt-3"
      :items="[
        { label: 'Budget', value: formatPlain(budget.limit) },
        { label: 'Terpakai', value: formatPlain(budget.spent) },
        {
          label: 'Sisa',
          value: formatPlain(budget.remaining),
          tone: budget.remaining < 0 ? 'bad' : undefined,
        },
      ]"
    />

    <div ref="root" :class="['-mx-3.5', keypad && 'pb-[380px]']">
      <button
        type="button"
        :aria-expanded="keypad"
        :aria-label="`Nominal budget ${formatPlain(amount)}, ubah`"
        class="block w-full px-[18px] pb-4 pt-4 text-left"
        @click="keypad = true"
      >
        <span class="flex justify-between gap-3 text-body text-muted-foreground"
          >Batas per {{ words.unit }}<span v-if="keypad" class="truncate">{{ expr }}</span></span
        >
        <span
          class="flex items-center font-extrabold leading-[1.15] tracking-[-0.03em]"
          :style="{ fontSize: `${size}px` }"
        >
          {{ formatPlain(amount) }}
          <span v-if="keypad" class="budget-caret" aria-hidden="true" />
        </span>
        <span class="mt-1 block text-row text-muted-foreground"
          >Jatah <b class="font-bold text-foreground">{{ formatPlain(share) }}</b> per hari</span
        >
      </button>

      <div class="border-t border-sep">
        <GroupRow
          title="Berlaku mulai"
          subtitle="Sebelumnya tetap nominal lama"
          class="min-h-[62px]!"
          chevron
          @click="startOpen = true"
        >
          <template #value>
            <b class="shrink-0 text-row font-bold">{{ startLabel }}</b>
          </template>
        </GroupRow>
        <GroupRow
          :title="`Bawa sisa ke ${words.unit} berikutnya`"
          :subtitle="`Sisa ${words.unit} lalu menambah batas ${words.unit} ini`"
          class="min-h-[62px]!"
        >
          <template #end>
            <IosSwitch v-model="carryOver" :label="`Bawa sisa ke ${words.unit} berikutnya`" />
          </template>
        </GroupRow>
      </div>

      <div v-if="budget && !keypad" class="border-t border-sep px-[18px] pt-4">
        <IosButton block variant="red" @click="remove">Hapus budget</IosButton>
      </div>
    </div>

    <Dock v-if="keypad" title="Nominal" hint="Bisa sambil menghitung" @close="keypad = false">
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
            startYear === y ? 'bg-foreground text-background' : 'bg-fill',
          ]"
          @click="pickStart(`${y}-01-01`)"
        >
          {{ y }}
        </button>
      </div>
    </IosSheet>
  </FormPage>
</template>

<style scoped>
.budget-caret {
  display: inline-block;
  width: 2px;
  height: 0.85em;
  margin-left: 4px;
  border-radius: 2px;
  background: var(--primary);
  animation: budget-blink 1.1s steps(1) infinite;
}
@keyframes budget-blink {
  50% {
    opacity: 0;
  }
}
</style>
