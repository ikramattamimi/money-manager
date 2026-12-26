<script setup lang="ts">
import { FILE_PREFIX } from '#shared/brand';
import { Download } from '@lucide/vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
import { groupStyle } from '@/features/accounts/style';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { slotQuery, type BudgetSlot } from '@/features/budgets/period';
import { slotTimeline } from '@/features/budgets/timeline';
import { useBudgetStatus } from '@/features/budgets/useBudgets';
import { useExportExcel } from '@/features/export/useExport';
import type { Transaction } from '@/features/transactions/api';
import { netAmount, summarize } from '@/features/transactions/effects';
import { formatPlain } from '@/lib/format';
import { MONTHS_LONG, periodRange } from '@/lib/time';
import BudgetRow from './BudgetRow.vue';
import TxMark from './TxMark.vue';

// Ringkasan bulan: sisa tiap budget dengan garis harinya, pengeluaran per grup
// akun (transfer tidak dihitung), banding bulan lalu, ekspor Excel. Dari 768px
// budget di kiri dan sisanya di kanan.
const props = defineProps<{
  year: number;
  month: number;
  list: Transaction[];
  /** Masuk/keluar bulan sebelumnya, untuk perbandingan */
  prev: { income: number; expense: number } | null;
}>();

const { monthStartDay } = useActiveBook();
const accounts = useAccounts();
const toast = useToast();
const exporter = useExportExcel();

const slot = computed<BudgetSlot>(() => ({
  period: 'monthly',
  start: `${props.year}-${String(props.month).padStart(2, '0')}-01`,
}));
const { views: budgets } = useBudgetStatus(slot);

const time = computed(() => slotTimeline(slot.value, monthStartDay.value));

const byGroup = computed(() => {
  const sums = new Map<string, number>();
  for (const t of props.list) {
    if (t.type !== 'expense' || t.is_adjustment) continue;
    const group = accounts.byId.value.get(t.account_id)?.group_id ?? 'none';
    sums.set(group, (sums.get(group) ?? 0) + netAmount(t));
  }
  return [...sums.entries()]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, value]) => {
      const group = accounts.groupById.value.get(id);
      return { id, label: group?.name ?? 'Tanpa grup', value, icon: groupStyle(group).icon };
    });
});
const transferOut = computed(() =>
  props.list.filter((t) => t.type === 'transfer').reduce((s, t) => s + t.amount, 0),
);

const prevName = computed(() => MONTHS_LONG[(props.month + 10) % 12]!);
const compare = computed(() => {
  if (!props.prev) return [];
  const now = summarize(props.list);
  const row = (label: string, cur: number, before: number, goodWhenLower: boolean) => {
    const delta = cur - before;
    const pct = before ? Math.round((Math.abs(delta) / before) * 100) : null;
    return {
      label,
      cap: !delta ? 'Sama' : `${delta < 0 ? 'Turun' : 'Naik'} ${formatPlain(Math.abs(delta))}`,
      delta: pct === null || !delta ? '' : `${delta > 0 ? '+' : '−'}${pct}%`,
      tone: delta < 0 === goodWhenLower ? ('inc' as const) : ('exp' as const),
    };
  };
  return [
    row('Pemasukan', now.income, props.prev.income, false),
    row('Pengeluaran', now.expense, props.prev.expense, true),
  ];
});

function exportMonth() {
  const range = periodRange(props.year, props.month, monthStartDay.value);
  const name = `${MONTHS_LONG[props.month - 1]} ${props.year}`;
  exporter.mutate(
    { ...range, filename: `${FILE_PREFIX}-${name.replace(/\s+/g, '-').toLowerCase()}.xlsx` },
    {
      onSuccess: (count) => toast.show(`${count} transaksi ${name} diekspor`),
      onError: (e) => toast.show(e.message),
    },
  );
}
</script>

<template>
  <SplitPane left="54%">
    <GroupedList label="Budget">
      <template #aside>
        <NuxtLink
          :to="`/stats/budget?${slotQuery(slot)}`"
          class="relative text-body font-bold text-foreground after:absolute after:-inset-3"
          >Atur</NuxtLink
        >
      </template>
      <p v-if="!budgets.length" class="m-0 px-[18px] py-2 text-body text-muted-foreground">
        Belum ada budget untuk bulan ini.
      </p>
      <BudgetRow
        v-for="b in budgets"
        :key="b.budget_id"
        :label="b.label"
        :limit="b.limit"
        :spent="b.spent"
        :time="time"
        :to="`/stats/budget/${b.category_id ?? 'total'}?${slotQuery(slot)}`"
      />
    </GroupedList>
    <template #side>
      <GroupedList label="Akun" aside="Pengeluaran">
        <p v-if="!byGroup.length" class="m-0 px-[18px] py-2 text-body text-muted-foreground">
          Belum ada pengeluaran.
        </p>
        <GroupRow
          v-for="g in byGroup"
          :key="g.id"
          bare
          :title="g.label"
          :value="formatPlain(g.value)"
          strong
        >
          <template #icon><ToneIcon :icon="g.icon" size="sm" /></template>
        </GroupRow>
      </GroupedList>

      <GroupedList v-if="transferOut" label="Transfer">
        <GroupRow title="Antar akun" subtitle="Tidak dihitung">
          <template #icon><TxMark transfer /></template>
          <template #value>
            <b class="shrink-0 text-lg font-bold tracking-[-0.01em] text-muted-foreground">{{
              formatPlain(transferOut)
            }}</b>
          </template>
        </GroupRow>
      </GroupedList>

      <GroupedList v-if="compare.length" :label="`Dibanding ${prevName}`">
        <GroupRow
          v-for="c in compare"
          :key="c.label"
          bare
          :title="c.label"
          :subtitle="c.cap"
          :value="c.delta"
          :value-tone="c.tone"
        />
      </GroupedList>

      <div class="px-[18px] pb-4 pt-3">
        <IosButton block variant="soft" :disabled="exporter.isPending.value" @click="exportMonth">
          <Download aria-hidden="true" />Ekspor {{ MONTHS_LONG[month - 1] }} ke Excel
        </IosButton>
      </div>
    </template>
  </SplitPane>
</template>
