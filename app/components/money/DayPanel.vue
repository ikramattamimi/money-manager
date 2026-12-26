<script setup lang="ts">
import IosButton from '@/components/ios/IosButton.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import type { Transaction } from '@/features/transactions/api';
import { dayParts, type Sums } from '@/features/transactions/grouping';
import { useTxDisplay } from '@/features/transactions/useTxDisplay';
import { formatPlain } from '@/lib/format';
import TxRow from './TxRow.vue';

// Isi satu hari di samping (atau di bawah) kalender layar lebar: judul hari,
// jumlahnya, transaksinya, dan tombol mencatat di tanggal itu. Di HP isinya
// tampil sebagai lembar (DaySheet).
const props = defineProps<{
  dayKey: string;
  items: Transaction[];
  sums: Sums;
  canAdd: boolean;
}>();
const emit = defineEmits<{ add: []; open: [tx: Transaction] }>();
const { rowView } = useTxDisplay();

const title = computed(() => {
  const p = dayParts(props.dayKey);
  return `${p.weekdayLong} ${p.num}`;
});
</script>

<template>
  <section :aria-label="title" class="pb-4 pt-1.5" aria-live="polite">
    <SectionHeader :label="title">
      <template #aside>
        <span class="flex shrink-0 gap-3">
          <span v-if="sums.income" class="text-inc">+{{ formatPlain(sums.income) }}</span>
          <span v-if="sums.expense">{{ formatPlain(sums.expense) }}</span>
        </span>
      </template>
    </SectionHeader>
    <p v-if="!items.length" class="m-0 px-[18px] py-2 text-body text-muted-foreground">
      Belum ada transaksi di tanggal ini.
    </p>
    <TxRow
      v-for="t in items"
      :id="t.id"
      :key="t.id"
      v-bind="rowView(t)"
      :selectable="false"
      @open="emit('open', t)"
    />
    <IosButton v-if="canAdd" variant="soft" class="mx-[18px] mt-3.5" @click="emit('add')"
      >Catat di tanggal ini</IosButton
    >
  </section>
</template>
