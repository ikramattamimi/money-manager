<script setup lang="ts">
import EmptyCard from '@/components/ios/EmptyCard.vue';
import AccountRow from '@/components/money/AccountRow.vue';
import { useAccountNet } from '@/features/stats/useAccountNet';
import { formatChange } from '@/lib/format';

// Isi Statistik saat Selisih dipilih: selisih dirinci per akun, jumlahnya sama
// persis dengan angka di header. Transfer ikut, jadi terlihat uangnya sekarang
// ada di akun mana. Ketuk akun = rincian akun.
const { query, list, bounds, style } = useAccountNet();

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
    v-if="query.error.value"
    class="mx-0! rounded-none!"
    title="Selisih per akun belum tersedia"
    :description="query.error.value.message"
  />
  <p v-else-if="!list" class="m-0 bg-card px-4 py-3.5 text-meta text-muted-foreground">
    Memuat akun…
  </p>
  <EmptyCard
    v-else-if="!list.length"
    class="mx-0! rounded-none!"
    title="Belum ada selisih"
    :description="`Tidak ada akun yang bertambah atau berkurang di ${bounds.label}.`"
  />
  <div
    v-else
    :class="[
      'mt-3 bg-card transition-opacity duration-200',
      query.isPlaceholderData.value && 'opacity-60',
    ]"
  >
    <AccountRow
      v-for="a in list"
      :key="a.id"
      :icon="style(a.id).icon"
      :tone="style(a.id).tone"
      :name="a.name"
      :subtitle="a.archived ? 'Diarsipkan' : undefined"
      :balance="formatChange(a.net)"
      :negative="a.net < 0"
      :selectable="false"
      @open="openAccount(a.id)"
    />
  </div>
</template>
