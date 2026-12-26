<script setup lang="ts">
import GroupRow from '@/components/ios/GroupRow.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import type { AccountSelisih } from '@/features/accounts/selisih';
import { formatMove } from '@/features/accounts/view';

// Lembar rincian Selisih akun: uang keluar masuk, lalu tiap transaksi yang
// membuatnya berbeda dari Statistik beserta pasangan kaitannya. Ketuk
// transaksi mana pun untuk membukanya. Jumlah semua baris = Selisih.
const open = defineModel<boolean>('open', { required: true });
defineProps<{ selisih: AccountSelisih; period: string }>();
const emit = defineEmits<{ open: [txId: string] }>();
</script>

<template>
  <IosSheet v-model:open="open" title="Selisih">
    <template #header>
      <span class="text-lg font-bold tracking-[-0.01em]">{{ formatMove(selisih.net) }}</span>
    </template>
    <div class="-mx-4">
      <GroupRow
        title="Uang keluar masuk"
        :subtitle="`Setoran dikurangi penarikan, ${period}`"
        :value="formatMove(selisih.flow)"
        strong
      />
      <div v-for="l in selisih.lines" :key="l.key" class="border-t border-sep">
        <GroupRow
          :title="l.label"
          :subtitle="l.detail"
          :value="formatMove(l.amount)"
          strong
          chevron
          @click="emit('open', l.txId)"
        />
        <!-- Pasangan kaitannya: menjorok, tanpa garis, supaya terbaca satu kelompok -->
        <GroupRow v-if="l.other" bare chevron class="pl-9!" @click="emit('open', l.other.txId)">
          <span class="truncate text-body font-semibold">{{ l.other.label }}</span>
          <span class="truncate text-label text-muted-foreground">{{ l.other.detail }}</span>
        </GroupRow>
      </div>
    </div>
    <p class="mb-0 mt-3 text-label text-muted-foreground">
      {{
        selisih.lines.length
          ? 'Uang yang diganti, koreksi saldo, dan biaya transfer tidak dihitung, sama seperti di Statistik.'
          : 'Sama dengan uang yang keluar masuk, tidak ada yang perlu disesuaikan.'
      }}
    </p>
  </IosSheet>
</template>
