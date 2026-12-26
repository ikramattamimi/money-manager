<script setup lang="ts">
import BudgetLine from '@/components/charts/BudgetLine.vue';
import { paceDays, paceLabel } from '@/features/budgets/pace';
import type { SlotTimeline } from '@/features/budgets/timeline';
import { formatPlain } from '@/lib/format';

// Satu budget di daftar: nama, laju dalam hari, sisa atau lewatnya, dan garis
// periode dengan penanda tanggal yang sudah dicapai uangnya. Ketuk = rincian.
const props = defineProps<{
  label: string;
  limit: number;
  spent: number;
  time: SlotTimeline;
  to: string;
}>();

const left = computed(() => props.limit - props.spent);
const pace = computed(() =>
  props.time.running ? paceDays(props, props.time.today, props.time.days) : null,
);
const status = computed(() =>
  pace.value === null
    ? `dari ${formatPlain(props.limit)}`
    : pace.value
      ? paceLabel(pace.value)
      : 'pas',
);
</script>

<template>
  <NuxtLink
    :to="to"
    class="budget-row block px-[18px] pb-2 pt-2.5 active:bg-fill-press"
    :aria-label="`${label}, ${status}, ${left < 0 ? 'lewat' : 'sisa'} ${formatPlain(Math.abs(left))}`"
  >
    <span class="flex items-baseline gap-2">
      <b class="min-w-0 truncate text-bar font-semibold leading-snug">{{ label }}</b>
      <span
        :class="[
          'shrink-0 text-label',
          pace !== null && pace < 0 ? 'font-bold text-bad' : 'text-muted-foreground',
        ]"
        >{{ status }}</span
      >
      <b
        :class="[
          'ml-auto shrink-0 text-lg font-bold leading-snug tracking-[-0.01em]',
          left < 0 && 'text-bad',
        ]"
        >{{ left < 0 ? 'lewat' : 'sisa' }} {{ formatPlain(Math.abs(left)) }}</b
      >
    </span>
    <BudgetLine :amounts="{ limit, spent }" :time="time" class="md:pt-0.5" />
  </NuxtLink>
</template>

<style scoped>
.budget-row {
  transition: background-color 120ms ease;
}
.budget-row + .budget-row {
  border-top: 1px solid var(--sep);
}
</style>
