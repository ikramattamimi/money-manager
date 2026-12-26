<script setup lang="ts">
import { ChevronLeft, ChevronRight, PiggyBank } from '@lucide/vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import NavBar from '@/components/ios/NavBar.vue';
import Segmented from '@/components/ios/Segmented.vue';
import { useActiveBook } from '@/features/books/useActiveBook';
import { BUDGET_PERIODS, BUDGET_WORDS } from '@/features/budgets/period';
import { useBudgetSlot } from '@/features/budgets/useBudgetSlot';
import { useBudgetStatus } from '@/features/budgets/useBudgets';
import { asTone, categoryIcon } from '@/features/categories/icons';
import { useCategories } from '@/features/categories/useCategories';
import { formatRupiah } from '@/lib/format';

// Atur budget (mockup budget-setting): semua kategori pengeluaran dengan
// budgetnya di periode terpilih; Mingguan, Bulanan, dan Tahunan diatur
// terpisah. Kategori bersub bisa dibuka untuk budget tiap
// sub. Ketuk = halaman nominal. Budget berlaku mulai periode yang dilihat.
definePageMeta({ layout: 'app' });
useHead({ title: 'Atur budget · Money Manager' });

const { canEdit } = useActiveBook();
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
    const subs = p.children.map((c) => ({ id: c.id, label: c.name, budget: budgetOf(c.id) }));
    // Induk tanpa limit sendiri: nominal yang tampil = jumlah budget sub-kategorinya
    const subSum = subs.reduce((s, x) => s + (x.budget?.limit ?? 0), 0);
    return {
      id: p.id,
      label: p.name,
      icon: categoryIcon(p.icon),
      tone: asTone(p.tone),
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
const amount = (b: { limit: number } | null) => (b ? formatRupiah(b.limit) : 'Rp 0');
const rp = (n: number) => formatRupiah(n);
const NuxtLink = resolveComponent('NuxtLink');
</script>

<template>
  <div
    class="-mx-3 -mt-[calc(env(safe-area-inset-top,0px)+8px)] md:mx-0 md:mt-0 md:flow-root md:overflow-clip md:rounded-2xl"
  >
    <NavBar title="Atur budget" back="Statistik" back-to="/stats" line>
      <div class="px-4 pb-1 pt-1.5">
        <Segmented v-model="kind" :options="BUDGET_PERIODS" label="Jenis budget" />
      </div>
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
          range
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

    <div class="mx-4 mt-3.5 overflow-hidden rounded-group bg-card">
      <component
        :is="canEdit ? NuxtLink : 'div'"
        :to="canEdit ? href('total') : undefined"
        class="set-row flex min-h-12 items-center gap-3 py-2 pl-4 pr-3.5 active:bg-fill-press"
      >
        <ToneIcon :icon="PiggyBank" tone="primary" size="sm" />
        <span class="flex min-w-0 flex-1 flex-col">
          <b class="text-label font-semibold">Semua pengeluaran</b>
          <span class="text-note text-muted-foreground">Budget total {{ words.adj }}</span>
        </span>
        <span
          :class="['shrink-0 text-amount', total ? 'font-semibold' : 'text-muted-foreground']"
          >{{ amount(total) }}</span
        >
      </component>
    </div>

    <div class="mx-4 mt-3.5 overflow-hidden rounded-group bg-card">
      <template v-for="r in rows" :key="r.id">
        <div class="set-row flex min-h-12 items-center">
          <component
            :is="canEdit ? NuxtLink : 'div'"
            :to="canEdit ? href(r.id) : undefined"
            class="flex min-w-0 flex-1 items-center gap-3 self-stretch py-2 pl-4 active:bg-fill-press"
          >
            <ToneIcon :icon="r.icon" :tone="r.tone" size="sm" />
            <span class="flex min-w-0 flex-1 flex-col">
              <b class="truncate text-label font-medium">{{ r.label }}</b>
              <span v-if="r.subs.length" class="truncate text-note text-muted-foreground">{{
                (r.fromSubs ? 'Jumlah sub-kategori · ' : '') + r.subs.map((s) => s.label).join(', ')
              }}</span>
            </span>
            <span
              :class="[
                'shrink-0 pr-2 text-amount',
                r.value ? 'font-semibold' : 'text-muted-foreground',
              ]"
              >{{ r.value ? rp(r.value) : 'Rp 0' }}</span
            >
          </component>
          <button
            v-if="r.subs.length"
            type="button"
            :aria-expanded="open === r.id"
            :aria-label="`${open === r.id ? 'Tutup' : 'Buka'} sub-kategori ${r.label}`"
            class="grid h-12 w-10 shrink-0 place-items-center text-chevron"
            @click="open = open === r.id ? null : r.id"
          >
            <ChevronRight
              class="chev size-[18px]"
              :style="{ transform: `rotate(${open === r.id ? 90 : 0}deg)` }"
              stroke-width="2.6"
              aria-hidden="true"
            />
          </button>
          <span v-else class="w-3.5" />
        </div>
        <template v-if="open === r.id">
          <component
            :is="canEdit ? NuxtLink : 'div'"
            v-for="s in r.subs"
            :key="s.id"
            :to="canEdit ? href(s.id) : undefined"
            class="set-row flex min-h-12 items-center gap-3 bg-surface-2 py-2 pl-14 pr-12 active:bg-fill-press"
          >
            <b class="min-w-0 flex-1 truncate text-label font-medium">{{ s.label }}</b>
            <span
              :class="[
                'shrink-0 text-amount',
                s.budget ? 'font-semibold' : 'text-muted-foreground',
              ]"
              >{{ amount(s.budget) }}</span
            >
          </component>
        </template>
      </template>
    </div>
    <p class="mx-8 mb-6 mt-2.5 text-note text-muted-foreground">
      Ketuk kategori untuk mengatur budget {{ words.adj }}. Nominal baru berlaku mulai {{ range }};
      {{ words.unit }} sebelumnya tidak berubah.
    </p>
  </div>
</template>

<style scoped>
.set-row {
  position: relative;
  transition: background-color 120ms ease;
}
.set-row + .set-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: 58px;
  right: 0;
  height: 0.5px;
  background: var(--sep);
}
.chev {
  transition: transform 200ms var(--ease-out);
}
</style>
