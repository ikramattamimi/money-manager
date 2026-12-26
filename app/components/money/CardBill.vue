<script setup lang="ts">
import { CalendarClock } from '@lucide/vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import type { Account } from '@/features/accounts/api';
import type { CardBill } from '@/features/accounts/billing';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { formatPlain } from '@/lib/format';
import { MONTHS_LONG, MONTHS_SHORT } from '@/lib/time';

// Kartu kredit di rincian akun: bagian "Tagihan Desember" dengan statusnya, empat
// baris ringkas (jatuh tempo, periode berjalan, rekening pembayar, yang sudah
// dibayar), lalu tombol Bayar tagihan yang membuka form transfer terisi (dari
// rekening pembayar terakhir ke kartu ini). Tagihan dihitung di AccountDetail
// (billing.ts) karena dipakai juga di strip atas.
const props = defineProps<{
  account: Account;
  /** null = tanggal cetak/jatuh tempo belum diatur */
  bill: CardBill | null;
  /** Rekening asal pembayaran terakhir */
  payerId: string | null;
}>();
const emit = defineEmits<{ settings: [] }>();

const { canEdit } = useActiveBook();
const { name } = useAccounts();
const editor = useTxEditor();

const short = (key: string) =>
  `${Number(key.slice(8))} ${MONTHS_SHORT[Number(key.slice(5, 7)) - 1]}`;
const STATUS = {
  paid: 'Lunas',
  open: 'Belum lunas',
  overdue: 'Lewat jatuh tempo',
  none: 'Tidak ada tagihan',
} as const;

const facts = computed(() => {
  const b = props.bill;
  if (!b) return [];
  return [
    { label: 'Jatuh tempo', value: short(b.last.due) },
    {
      label: 'Periode berjalan',
      value: `${short(b.current.start)} sampai ${short(b.current.end)}`,
    },
    {
      label: 'Rekening pembayar',
      value: props.payerId ? name(props.payerId) || 'Akun lain' : 'Dipilih saat bayar',
    },
    ...(b.owed
      ? [{ label: 'Sudah dibayar', value: `${formatPlain(b.paid)} dari ${formatPlain(b.owed)}` }]
      : []),
  ];
});

function pay() {
  const b = props.bill;
  if (!b) return;
  editor.create({
    type: 'transfer',
    amount: b.remaining,
    accountId: props.payerId,
    toAccountId: props.account.id,
    categoryId: null,
    note: `Bayar tagihan ${props.account.name} ${MONTHS_LONG[b.last.month - 1]}`,
    occurredAt: null,
  });
}
</script>

<template>
  <section class="border-t border-sep pb-1.5">
    <GroupRow
      v-if="!bill"
      title="Atur tanggal tagihan"
      subtitle="Supaya tagihan per periode bisa dihitung"
      :chevron="canEdit"
      v-on="canEdit ? { click: () => emit('settings') } : {}"
    >
      <template #icon><ToneIcon :icon="CalendarClock" /></template>
    </GroupRow>
    <template v-else>
      <SectionHeader :label="`Tagihan ${MONTHS_LONG[bill.last.month - 1]}`">
        <template #aside>
          <span :class="['shrink-0', bill.status === 'overdue' && 'text-bad']">{{
            STATUS[bill.status]
          }}</span>
        </template>
      </SectionHeader>
      <dl class="m-0 px-[18px] pb-1">
        <div v-for="f in facts" :key="f.label" class="flex items-baseline gap-3 py-[5px]">
          <dt class="flex-1 text-body text-muted-foreground">{{ f.label }}</dt>
          <dd class="m-0 min-w-0 truncate text-row font-semibold">{{ f.value }}</dd>
        </div>
      </dl>
      <div v-if="canEdit && bill.remaining > 0" class="px-[18px] pb-2.5 pt-1.5">
        <IosButton block class="md:max-w-[360px]" @click="pay"
          >Bayar tagihan {{ formatPlain(bill.remaining) }}</IosButton
        >
      </div>
    </template>
  </section>
</template>
