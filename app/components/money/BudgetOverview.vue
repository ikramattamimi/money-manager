<script setup lang="ts">
import { ChevronDown, Layers } from '@lucide/vue';
import HatBrim from '@/components/base/HatBrim.vue';
import BudgetLine from '@/components/charts/BudgetLine.vue';
import CatCoin from '@/components/data/CatCoin.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import { useActiveBook } from '@/features/books/useActiveBook';
import { budgetTotal, paceDays, paceLabel } from '@/features/budgets/pace';
import { BUDGET_WORDS, slotLabel, slotQuery, type BudgetSlot } from '@/features/budgets/period';
import { budgetSummary, slotTimeline } from '@/features/budgets/timeline';
import { useBudgetStatus } from '@/features/budgets/useBudgets';
import { useCategories } from '@/features/categories/useCategories';
import { fitText } from '@/lib/fitText';
import { formatPlain } from '@/lib/format';
import BudgetRow from './BudgetRow.vue';

// Tab Budget di Statistik: sisa periode ini dengan koin bertopi, lajunya dalam
// hari, lalu garis periode dengan penanda bukti di tanggal yang sudah dicapai
// uangnya. HP: satu garis besar untuk semuanya dan daftar per kategori; dari
// 768px tabel dengan satu garis "hari ini" menembus semua baris.
// "Lewat budget" mendaftar kategori yang sudah lewat, terbesar dulu. "Lainnya" =
// pengeluaran di luar kategori yang punya budget. Jenis budget mengikuti jenis
// periode Statistik.
const props = defineProps<{
  budgetSlot: BudgetSlot;
  /** Total pengeluaran periode itu (untuk baris Lainnya); null = tidak diketahui */
  expenseTotal: number | null;
}>();

const { canEdit, monthStartDay } = useActiveBook();
const { md } = useBreakpoint();
const categories = useCategories();
const slot = computed(() => props.budgetSlot);
const words = computed(() => BUDGET_WORDS[slot.value.period]);
const { query, views } = useBudgetStatus(slot);

const time = computed(() => slotTimeline(slot.value, monthStartDay.value));
const total = computed(() => budgetTotal(views.value));
const summary = computed(() =>
  total.value
    ? budgetSummary(total.value, time.value, {
        unit: words.value.unit,
        label: slotLabel(slot.value, monthStartDay.value),
      })
    : null,
);
const over = computed(() => (total.value?.remaining ?? 0) < 0);
const hero = computed(() => formatPlain(Math.abs(total.value?.remaining ?? 0)));
const visible = computed(() =>
  total.value?.limit ? Math.max(0, total.value.remaining / total.value.limit) : 0,
);

const perCategory = computed(() => views.value.filter((v) => v.category_id));
const other = computed(() => {
  if (props.expenseTotal === null || !perCategory.value.length) return null;
  return Math.max(0, props.expenseTotal - perCategory.value.reduce((s, v) => s + v.spent, 0));
});
const href = (key: string) => `/stats/budget/${key}?${slotQuery(slot.value)}`;
const settings = computed(() => `/stats/budget?${slotQuery(slot.value)}`);

/** Kategori yang budgetnya sudah terlampaui, selisih terbesar dulu */
const overRows = computed(() =>
  perCategory.value.filter((b) => b.remaining < 0).sort((a, b) => a.remaining - b.remaining),
);
const overOpen = ref(false);
const overTotal = computed(() => overRows.value.reduce((s, o) => s - o.remaining, 0));
/** Sisa kalau tidak ada yang lewat: jumlah sisa kategori yang masih punya sisa */
const remainingIfOk = computed(() =>
  perCategory.value.reduce((s, v) => s + Math.max(0, v.remaining), 0),
);

const rows = computed(() =>
  perCategory.value.map((b) => {
    const pace = time.value.running ? paceDays(b, time.value.today, time.value.days) : null;
    return {
      key: b.category_id,
      label: b.label,
      limit: b.limit,
      spent: b.spent,
      tone: categories.tone(categories.byId.value.get(b.category_id)?.parent_id ?? b.category_id),
      status: pace === null ? '' : pace ? paceLabel(pace) : 'pas',
      bad: (pace ?? 0) < 0,
      value: `${b.remaining < 0 ? 'lewat' : 'sisa'} ${formatPlain(Math.abs(b.remaining))}`,
      over: b.remaining < 0,
    };
  }),
);

// Letak topi di kepala: koin penuh tidak menyentuh garis periode di bawahnya
const PHONE = { height: 210, right: 76, y: 74, size: 96, brim: 13 };
const WIDE = { height: 290, right: 160, y: 122, size: 136, brim: 14 };
const box = computed(() => (md.value ? WIDE : PHONE));
const root = ref<HTMLElement>();
const width = useElementWidth(root, 390);
const heroSize = computed(() =>
  md.value
    ? fitText(hero.value, width.value - 330, 62, 36)
    : fitText(hero.value, width.value - 166, 47, 26),
);
</script>

<template>
  <EmptyCard
    v-if="!query.isPending.value && !views.length"
    :title="`Belum ada budget ${words.adj}`"
    :description="`Atur budget total atau per kategori. Budget berlaku terus ke ${words.unit} berikutnya sampai diubah.`"
  >
    <IosButton v-if="canEdit" variant="soft" :to="settings">Atur budget</IosButton>
  </EmptyCard>
  <!-- Data periode sebelumnya sambil menunggu: redup, sama seperti donat -->
  <div
    v-else-if="total && summary"
    :class="['transition-opacity duration-200', query.isPlaceholderData.value && 'opacity-60']"
  >
    <div ref="root" class="relative h-[176px] md:h-[236px]">
      <HatBrim v-bind="box" :width="width" :visible="visible" />
      <div class="absolute left-[18px] top-1 md:left-9 md:top-3.5">
        <p class="m-0 text-body text-muted-foreground md:text-bar">{{ summary.caption }}</p>
        <p
          :class="['m-0 font-extrabold leading-[1.1] tracking-[-0.03em]', over && 'text-bad']"
          :style="{ fontSize: `${heroSize}px` }"
        >
          {{ hero }}
        </p>
      </div>
      <div
        class="absolute left-[18px] top-[114px] flex items-center gap-7 md:left-9 md:top-[160px]"
      >
        <div>
          <p
            :class="[
              'm-0 text-2xl font-extrabold leading-[1.15] tracking-[-0.01em] md:text-[27px]',
              summary.bad && 'text-bad',
            ]"
          >
            {{ summary.headline }}
          </p>
          <p class="m-0 mt-0.5 text-body text-muted-foreground md:text-row">{{ summary.detail }}</p>
        </div>
        <IosButton v-if="canEdit && md" variant="soft" :to="settings">Atur budget</IosButton>
      </div>
    </div>

    <!-- HP: satu garis besar, lalu daftar kategori -->
    <template v-if="!md">
      <NuxtLink
        :to="href('total')"
        class="block px-[18px] pb-2 active:opacity-60"
        aria-label="Rincian semua pengeluaran"
      >
        <BudgetLine :amounts="total" :time="time" :marker="40" :bar="7" labels />
      </NuxtLink>
      <div v-if="overRows.length" class="border-t border-sep">
        <button
          type="button"
          :aria-expanded="overOpen"
          class="flex min-h-[52px] w-full items-center gap-2 px-[18px] text-left active:bg-fill-press"
          @click="overOpen = !overOpen"
        >
          <span class="min-w-0 flex-1 truncate text-bar font-semibold"
            >{{ overRows.length }} kategori lewat budget</span
          >
          <b class="shrink-0 text-lg font-bold tracking-[-0.01em] text-bad">{{
            formatPlain(overTotal)
          }}</b>
          <ChevronDown
            :class="['chev size-[18px] shrink-0 text-muted-foreground', overOpen && 'rotate-180']"
            stroke-width="2.4"
            aria-hidden="true"
          />
        </button>
        <div v-if="overOpen" class="mx-3 mb-3 rounded-[18px] bg-fill px-3.5 py-1.5">
          <NuxtLink
            v-for="o in overRows"
            :key="o.category_id"
            :to="href(o.category_id)"
            class="flex min-h-[42px] items-center gap-3 text-row active:opacity-60"
          >
            <span class="min-w-0 flex-1 truncate font-semibold">{{ o.label }}</span>
            <b class="shrink-0 font-bold text-bad">{{ formatPlain(-o.remaining) }}</b>
          </NuxtLink>
          <p class="m-0 border-t border-sep py-2 text-label text-muted-foreground">
            Tanpa kelebihan ini masih ada sisa {{ formatPlain(remainingIfOk) }}.
          </p>
        </div>
      </div>
      <div class="border-t border-sep">
        <SectionHeader label="Per kategori">
          <template v-if="canEdit" #aside>
            <NuxtLink
              :to="settings"
              class="relative text-body font-bold text-foreground after:absolute after:-inset-3"
              >Atur</NuxtLink
            >
          </template>
        </SectionHeader>
        <BudgetRow
          v-for="b in rows"
          :key="b.key"
          :label="b.label"
          :limit="b.limit"
          :spent="b.spent"
          :time="time"
          :to="href(b.key)"
        />
        <p v-if="!rows.length" class="m-0 px-[18px] py-2 text-body text-muted-foreground">
          Belum ada budget per kategori.
        </p>
      </div>
    </template>

    <!-- Tablet dan desktop: tabel, satu garis hari ini untuk semua baris -->
    <div v-else class="relative border-t border-sep">
      <div v-if="time.running" class="budget-cols absolute inset-x-0 bottom-0 top-[88px]">
        <span />
        <span class="relative mx-4 self-stretch"
          ><i
            class="absolute inset-y-0 w-[1.5px] -translate-x-1/2 bg-track"
            :style="{ left: `${(time.today / time.days) * 100}%` }"
        /></span>
      </div>
      <NuxtLink :to="href('total')" class="budget-cols budget-row min-h-24">
        <span>
          <b class="block text-[21px] font-extrabold leading-tight">Semua</b>
          <small
            :class="['text-label', summary.bad ? 'font-bold text-bad' : 'text-muted-foreground']"
            >{{ time.running ? summary.headline.toLowerCase() : '' }}</small
          >
        </span>
        <BudgetLine class="mx-4" :amounts="total" :time="time" :marker="44" :bar="8" labels />
        <span class="text-right">
          <b class="block text-[21px] font-bold leading-snug tracking-[-0.01em]">{{
            formatPlain(total.spent)
          }}</b>
          <small class="text-label text-muted-foreground"
            >dari {{ formatPlain(total.limit) }}</small
          >
        </span>
      </NuxtLink>
      <NuxtLink
        v-for="b in rows"
        :key="b.key"
        :to="href(b.key)"
        class="budget-cols budget-row min-h-[84px]"
      >
        <span class="flex min-w-0 items-center gap-3">
          <CatCoin :tone="b.tone" />
          <span class="min-w-0">
            <b class="block truncate text-lg font-semibold leading-tight">{{ b.label }}</b>
            <small
              :class="['text-label', b.bad ? 'font-bold text-bad' : 'text-muted-foreground']"
              >{{ b.status }}</small
            >
          </span>
        </span>
        <BudgetLine
          class="relative mx-4 -mt-2"
          :amounts="b"
          :time="time"
          :marker="36"
          :bar="6"
          :tick="false"
        />
        <span class="text-right">
          <b
            :class="[
              'block text-[19px] font-bold leading-snug tracking-[-0.01em]',
              b.over && 'text-bad',
            ]"
            >{{ b.value }}</b
          >
          <small class="text-label text-muted-foreground">dari {{ formatPlain(b.limit) }}</small>
        </span>
      </NuxtLink>
    </div>

    <div v-if="other !== null" class="border-t border-sep bg-background md:px-[18px]">
      <GroupRow
        title="Lainnya"
        subtitle="Kategori tanpa budget"
        :value="formatPlain(other)"
        strong
        chevron
        :to="href('other')"
        class="relative md:min-h-[68px]!"
      >
        <template v-if="md" #icon><ToneIcon :icon="Layers" size="sm" /></template>
      </GroupRow>
    </div>
    <p v-if="md && overRows.length" class="m-0 px-9 py-3 text-body text-muted-foreground">
      {{ overRows.length }} kategori lewat budget, jumlahnya
      <b class="font-bold text-bad">{{ formatPlain(overTotal) }}</b
      >. Tanpa kelebihan ini masih ada sisa {{ formatPlain(remainingIfOk) }}.
    </p>
  </div>
</template>

<style scoped>
.budget-cols {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr) 150px;
  align-items: center;
  padding-inline: 36px;
}
@media (min-width: 1024px) {
  .budget-cols {
    grid-template-columns: 230px minmax(0, 1fr) 180px;
  }
}
.budget-row {
  position: relative;
  transition: background-color 120ms ease;
}
.budget-row + .budget-row {
  border-top: 1px solid var(--sep);
}
.budget-row:active {
  background: var(--fill-press);
}
.chev {
  transition: transform 200ms var(--ease-out);
}
@media (prefers-reduced-motion: reduce) {
  .chev {
    transition: none;
  }
}
</style>
