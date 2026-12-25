<script setup lang="ts">
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import AccountRow from '@/components/money/AccountRow.vue';
import { useAccountNet } from '@/features/stats/useAccountNet';
import { formatChange, formatRupiah } from '@/lib/format';

// Isi Statistik saat Selisih dipilih: uangnya ada di akun mana. Hanya akun yang
// bertambah (transfer ikut), lalu satu baris sisa supaya jumlahnya sama dengan
// selisih. Ketuk akun = rincian akun.
const props = defineProps<{
  net: number;
  /** `net` sudah milik periode terpilih */ ready: boolean;
}>();

const { view, stale, error, unavailable, bounds, style } = useAccountNet(
  toRef(props, 'net'),
  toRef(props, 'ready'),
);

// Rincian akun hanya mengenal bulan: buka bulan terakhir periode ini, atau bulan
// berjalan kalau periodenya belum selesai (mis. tahun ini)
const accountMonth = useSelectedMonth('accounts');
function openAccount(id: string) {
  const { endYear, endMonth } = bounds.value;
  const now = accountMonth.current.value;
  if (endYear * 12 + endMonth > now.year * 12 + now.month) accountMonth.goToday();
  else accountMonth.set(endYear, endMonth);
  navigateTo(`/accounts/${id}`);
}
</script>

<template>
  <EmptyCard
    v-if="unavailable || (error && (!view || stale))"
    class="mx-0! rounded-none!"
    title="Daftar akun belum tersedia"
    :description="error?.message ?? 'Saldo per periode belum ada di database.'"
  />
  <p v-else-if="!view" class="m-0 bg-card px-4 py-3.5 text-meta text-muted-foreground">
    Memuat akun…
  </p>
  <EmptyCard
    v-else-if="!view.gains.length"
    :class="['mx-0! rounded-none!', stale && 'opacity-60']"
    title="Tidak ada akun yang bertambah"
    :description="`Tidak ada akun yang uangnya bertambah di ${bounds.label}.`"
  />
  <div v-else :class="['mt-3 bg-card transition-opacity duration-200', stale && 'opacity-60']">
    <AccountRow
      v-for="a in view.gains"
      :key="a.id"
      :icon="style(a.id).icon"
      :tone="style(a.id).tone"
      :name="a.name"
      :subtitle="a.archived ? 'Diarsipkan' : undefined"
      :balance="formatRupiah(a.gain)"
      :selectable="false"
      @open="openAccount(a.id)"
    />
    <GroupRow
      v-if="view.rest"
      class="shadow-[inset_0_0.5px_0_var(--sep)]"
      :title="view.rest < 0 ? 'Berkurang di akun lain, dll.' : 'Lainnya'"
      :value="formatChange(view.rest)"
    />
  </div>
</template>
