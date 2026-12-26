<script setup lang="ts">
import YearScroller from '@/components/charts/YearScroller.vue';
import type { BudgetPeriod } from '@/features/budgets/period';
import { formatPlain } from '@/lib/format';

// Batang pengeluaran satu budget sepanjang tahun, garis putus-putus = batasnya.
// Periode terpilih tinta, sisanya abu; bagian yang melewati batas merah. Ketuk
// batang = pindah periode. Bulanan 12 batang selebar layar (yang belum datang
// kosong), tahunan 6 batang, mingguan digeser karena sampai 53 batang.
const props = defineProps<{
  year: number;
  period: BudgetPeriod;
  points: { key: string; label: string; spent: number; budget: number; selected?: boolean }[];
  label: string;
  loading?: boolean;
  /** Mingguan: menarik melewati ujung = pindah tahun */
  canPrev: boolean;
  canNext: boolean;
}>();
const emit = defineEmits<{ pick: [key: string]; year: [delta: 1 | -1] }>();

const WEEK_COL = 52;
const weekly = computed(() => props.period === 'weekly');
const tween = useTweened(() => props.points.flatMap((p) => [p.spent, p.budget]));
const max = computed(() => Math.max(1, ...tween.value));
const pct = (n: number) => `${Math.round((n / max.value) * 1e4) / 100}%`;
const cols = computed(() =>
  props.points.map((p, i) => {
    const spent = tween.value[i * 2] ?? 0;
    const budget = tween.value[i * 2 + 1] ?? 0;
    const over = p.budget > 0 && p.spent > p.budget;
    return {
      ...p,
      short: props.period === 'monthly' ? p.label.charAt(0) : p.label,
      over,
      bar: spent > 0.5 ? `max(4px, ${pct(spent)})` : '0px',
      limit: pct(budget),
      excess: `${spent > budget && budget > 0 ? Math.round(((spent - budget) / spent) * 1e4) / 100 : 0}%`,
      aria: [
        `${p.label}${props.period === 'monthly' ? ` ${props.year}` : ''}: terpakai ${formatPlain(p.spent)}`,
        p.budget && `batas ${formatPlain(p.budget)}`,
        over && 'melebihi budget',
      ]
        .filter(Boolean)
        .join(', '),
    };
  }),
);
/** Bulan yang belum datang tetap mendapat tempat supaya lebar batang tidak berubah */
const blanks = computed(() =>
  props.period === 'monthly' ? [...'JFMAMJJASOND'].slice(props.points.length) : [],
);
const active = computed(() => props.points.findIndex((p) => p.selected));
</script>

<template>
  <component
    :is="weekly ? YearScroller : 'div'"
    v-bind="
      weekly
        ? {
            year,
            count: points.length,
            active,
            col: WEEK_COL,
            canPrev,
            canNext,
            hideYear: true,
            onYear: (d: 1 | -1) => emit('year', d),
          }
        : {}
    "
  >
    <div
      :class="[
        'flex h-[112px] items-stretch transition-opacity duration-200 md:h-[210px]',
        loading && 'opacity-60',
      ]"
      :style="weekly ? { width: `${points.length * WEEK_COL}px` } : undefined"
      role="group"
      :aria-label="label"
    >
      <button
        v-for="c in cols"
        :key="c.key"
        type="button"
        :aria-label="c.aria"
        :aria-pressed="!!c.selected"
        class="group flex min-w-0 flex-1 flex-col gap-[3px] rounded-lg pt-1 active:bg-fill-press md:gap-[5px]"
        @click="emit('pick', c.key)"
      >
        <span class="relative block w-full flex-1">
          <i
            :class="[
              'absolute inset-x-1 bottom-0 overflow-hidden rounded-[7px] md:inset-x-1.5 md:rounded-[10px]',
              c.selected ? 'bg-foreground' : 'bg-track',
            ]"
            :style="{ height: c.bar }"
          >
            <i
              v-if="c.over"
              :class="['absolute inset-x-0 top-0 bg-coin', !c.selected && 'opacity-55']"
              :style="{ height: c.excess }"
            />
          </i>
          <i
            v-if="c.budget > 0"
            class="absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground"
            :style="{ bottom: c.limit }"
          />
        </span>
        <span
          :class="[
            'block w-full truncate text-center text-meta leading-[18px] md:text-label',
            c.selected ? 'font-extrabold text-foreground' : 'text-muted-foreground',
          ]"
          >{{ c.short }}</span
        >
      </button>
      <span
        v-for="(b, i) in blanks"
        :key="`k${i}`"
        class="flex min-w-0 flex-1 items-end justify-center text-meta leading-[18px] text-muted-foreground opacity-60 md:text-label"
        aria-hidden="true"
        >{{ b }}</span
      >
    </div>
  </component>
</template>
