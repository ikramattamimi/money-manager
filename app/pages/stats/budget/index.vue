<script setup lang="ts">
import { ChevronDown, ChevronRight } from '@lucide/vue';
import CatMark from '@/components/data/CatMark.vue';
import NavBar from '@/components/ios/NavBar.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import Segmented from '@/components/ios/Segmented.vue';
import StepNav from '@/components/ios/StepNav.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
import { useActiveBook } from '@/features/books/useActiveBook';
import { dailyShare } from '@/features/budgets/pace';
import { BUDGET_PERIODS, BUDGET_WORDS } from '@/features/budgets/period';
import { slotTimeline } from '@/features/budgets/timeline';
import { useBudgetSlot } from '@/features/budgets/useBudgetSlot';
import { useBudgetStatus } from '@/features/budgets/useBudgets';
import { useCategories } from '@/features/categories/useCategories';
import { fitText } from '@/lib/fitText';
import { formatPlain } from '@/lib/format';

// Atur budget: budget semua pengeluaran ditulis besar dengan jatah hariannya,
// lalu tiap kategori; Mingguan, Bulanan, dan Tahunan diatur terpisah. Kategori
// bersub bisa dibuka untuk budget tiap sub. Ketuk = halaman nominal. Budget
// berlaku mulai periode yang dilihat. Dari 768px kategorinya di kolom kanan.
definePageMeta({ layout: 'app' });
useHead({ title: 'Atur budget' });

const { canEdit, monthStartDay } = useActiveBook();
const { slot, shift, canNext, setKind, label: range, key } = useBudgetSlot();
const { views } = useBudgetStatus(slot);
const kind = computed({ get: () => slot.value.period, set: setKind });
const words = computed(() => BUDGET_WORDS[slot.value.period]);
const categories = useCategories();

const budgetOf = (id: string | null) => views.value.find((v) => v.category_id === id) ?? null;
const open = ref<string | null>(null);

const rows = computed(() =>
  categories.tree('expense').map((p) => {
    const own = budgetOf(p.id);
    const subs = p.children.map((c) => ({
      id: c.id,
      label: categories.label(c.id),
      budget: budgetOf(c.id),
    }));
    // Induk tanpa limit sendiri: nominal yang tampil = jumlah budget sub-kategorinya
    const subSum = subs.reduce((s, x) => s + (x.budget?.limit ?? 0), 0);
    return {
      id: p.id,
      label: categories.label(p.id),
      mark: categories.mark(p.id),
      own,
      subs,
      subSum,
      value: own ? own.limit : subSum,
      fromSubs: !own && subSum > 0,
    };
  }),
);
const total = computed(() => budgetOf(null));
const href = (id: string) => `/stats/budget/${id}/edit?${key.value}`;
const days = computed(() => slotTimeline(slot.value, monthStartDay.value).days);
/** Nominal atau "Belum diatur" */
const amount = (limit: number | undefined) => (limit ? formatPlain(limit) : 'Belum diatur');
const perDay = (limit: number) => `${formatPlain(dailyShare(limit, days.value))} per hari`;
const { md } = useBreakpoint();
const hero = ref<HTMLElement>();
const heroWidth = useElementWidth(hero, 354);
const heroSize = computed(() =>
  total.value
    ? fitText(formatPlain(total.value.limit), heroWidth.value, md.value ? 56 : 47, 28)
    : 30,
);
const NuxtLink = resolveComponent('NuxtLink');
</script>

<template>
  <div class="page-bleed">
    <NavBar title="Atur budget" back="Budget" back-to="/stats">
      <template #aside>
        <StepNav
          :label="range"
          :unit="words.Unit"
          :can-next="canNext"
          @prev="shift(-1)"
          @next="shift(1)"
        />
      </template>
    </NavBar>

    <SplitPane left="44%" full>
      <div class="px-[18px] pt-3">
        <Segmented v-model="kind" :options="BUDGET_PERIODS" label="Jenis budget" />
      </div>
      <component
        :is="canEdit ? NuxtLink : 'div'"
        :to="canEdit ? href('total') : undefined"
        class="block px-[18px] pb-4 pt-5 active:opacity-60"
      >
        <span class="block text-body text-muted-foreground md:text-row">Semua pengeluaran</span>
        <b
          ref="hero"
          :class="[
            'block font-extrabold leading-[1.15] tracking-[-0.03em]',
            !total && 'text-muted-foreground',
          ]"
          :style="{ fontSize: `${heroSize}px` }"
          >{{ amount(total?.limit) }}</b
        >
        <span v-if="total" class="mt-1 block text-row text-muted-foreground"
          >Jatah
          <b class="font-bold text-foreground">{{ formatPlain(dailyShare(total.limit, days)) }}</b>
          per hari</span
        >
        <span v-else-if="canEdit" class="mt-1 block text-row text-muted-foreground"
          >Ketuk untuk mengisi budget {{ words.adj }}</span
        >
      </component>

      <template #side>
        <SectionHeader
          label="Per kategori"
          :aside="BUDGET_PERIODS.find((p) => p.value === kind)?.label"
        />
        <template v-for="r in rows" :key="r.id">
          <div class="set-row flex min-h-[62px] items-center">
            <component
              :is="canEdit ? NuxtLink : 'div'"
              :to="canEdit ? href(r.id) : undefined"
              class="press flex min-w-0 flex-1 items-center gap-3 self-stretch py-1.5 pl-[18px]"
            >
              <CatMark v-bind="r.mark" />
              <span class="min-w-0 flex-1">
                <b class="block truncate text-bar font-semibold leading-snug">{{ r.label }}</b>
                <small
                  v-if="r.value || r.subs.length"
                  class="block truncate text-label leading-snug text-muted-foreground"
                  >{{
                    r.value
                      ? `${perDay(r.value)}${r.fromSubs ? ', dari sub-kategori' : ''}`
                      : `${r.subs.length} sub-kategori`
                  }}</small
                >
              </span>
              <b
                :class="[
                  'shrink-0 pr-1',
                  r.value
                    ? 'text-lg font-bold tracking-[-0.01em]'
                    : 'text-body font-normal text-muted-foreground',
                ]"
                >{{ amount(r.value) }}</b
              >
            </component>
            <button
              v-if="r.subs.length"
              type="button"
              :aria-expanded="open === r.id"
              :aria-label="`${open === r.id ? 'Tutup' : 'Buka'} sub-kategori ${r.label}`"
              class="press grid w-11 shrink-0 place-items-center self-stretch text-muted-foreground"
              @click="open = open === r.id ? null : r.id"
            >
              <ChevronDown
                :class="['chev size-[18px]', open === r.id && 'rotate-180']"
                stroke-width="2.4"
                aria-hidden="true"
              />
            </button>
            <span v-else class="grid w-11 shrink-0 place-items-center text-muted-foreground">
              <ChevronRight
                v-if="canEdit"
                class="size-[18px]"
                stroke-width="2.4"
                aria-hidden="true"
              />
            </span>
          </div>
          <div v-if="open === r.id" class="mx-3 mb-3 rounded-[18px] bg-fill py-1">
            <component
              :is="canEdit ? NuxtLink : 'div'"
              v-for="s in r.subs"
              :key="s.id"
              :to="canEdit ? href(s.id) : undefined"
              class="flex min-h-11 items-center gap-3 px-3.5 text-row active:opacity-60"
            >
              <span class="min-w-0 flex-1 truncate font-semibold">{{ s.label }}</span>
              <b
                :class="[
                  'shrink-0',
                  s.budget ? 'font-bold' : 'text-body font-normal text-muted-foreground',
                ]"
                >{{ amount(s.budget?.limit) }}</b
              >
            </component>
          </div>
        </template>
        <p class="mx-[18px] mb-6 mt-3 text-label text-muted-foreground">
          Nominal baru berlaku mulai {{ range }}. {{ words.Unit }} sebelumnya tidak berubah.
        </p>
      </template>
    </SplitPane>
  </div>
</template>

<style scoped>
.press {
  transition: background-color 120ms ease;
}
.press:active {
  background: var(--fill-press);
}
.set-row ~ .set-row {
  border-top: 1px solid var(--sep);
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
