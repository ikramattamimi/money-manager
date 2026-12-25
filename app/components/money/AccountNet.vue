<script setup lang="ts">
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import AccountRow from '@/components/money/AccountRow.vue';
import { groupStyle } from '@/features/accounts/style';
import type { AccountChange } from '@/features/stats/accountNet';
import { useAccountNet } from '@/features/stats/useAccountNet';
import { formatChange, formatRupiah } from '@/lib/format';

// Isi Statistik saat Selisih dipilih: di akun mana selisihnya berada. Perubahan
// saldo per akun (transfer ikut), per grup dengan urutan tab Akun, lalu hal yang
// membuat jumlahnya berbeda dari selisih. Ketuk akun = rincian akun.
const props = defineProps<{
  net: number;
  /** `net` sudah milik periode terpilih */ ready: boolean;
}>();

const { view, stale, error, unavailable, bounds } = useAccountNet(
  toRef(props, 'net'),
  toRef(props, 'ready'),
);

const tone = (v: number) => (v > 0 ? 'inc' : v < 0 ? 'exp' : undefined);
const subtitle = (a: AccountChange) =>
  [a.archived && 'Diarsipkan', `Saldo akhir ${formatRupiah(a.end)}`].filter(Boolean).join(' · ');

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
    title="Rincian per akun belum tersedia"
    :description="error?.message ?? 'Saldo per periode belum ada di database.'"
  />
  <p v-else-if="!view" class="m-0 bg-card px-4 py-3.5 text-meta text-muted-foreground">
    Memuat perubahan saldo…
  </p>
  <div v-else :class="['transition-opacity duration-200', stale && 'opacity-60']">
    <EmptyCard
      v-if="!view.groups.length"
      class="mx-0! rounded-none!"
      title="Saldo tidak berubah"
      :description="`Tidak ada akun yang saldonya berubah di ${bounds.label}.`"
    />
    <GroupedList
      v-for="g in view.groups"
      :key="g.group.id"
      wide
      :label="g.group.name"
      :aside="formatChange(g.change)"
    >
      <AccountRow
        v-for="a in g.accounts"
        :key="a.id"
        :icon="groupStyle(g.group).icon"
        :tone="groupStyle(g.group).tone"
        :name="a.name"
        :subtitle="subtitle(a)"
        :balance="formatChange(a.change)"
        :negative="a.change < 0"
        :positive="a.change > 0"
        :selectable="false"
        @open="openAccount(a.id)"
      />
    </GroupedList>

    <GroupedList v-if="view.extras.length" wide label="Tidak dihitung di selisih">
      <GroupRow title="Selisih" :value="formatChange(view.net)" strong />
      <GroupRow
        v-for="l in view.extras"
        :key="l.key"
        :title="l.label"
        :value="formatChange(l.value)"
        :value-tone="tone(l.value)"
      />
      <GroupRow title="Perubahan saldo semua akun" :value="formatChange(view.change)" strong />
    </GroupedList>
  </div>
</template>
