<script setup lang="ts">
import GroupRow from '@/components/ios/GroupRow.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import type { AccountSelisih } from '@/features/accounts/selisih';
import { formatChange } from '@/lib/format';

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
      <span :class="['text-row font-bold', selisih.net < 0 && 'text-exp']">{{
        formatChange(selisih.net)
      }}</span>
    </template>
    <div class="overflow-hidden rounded-[14px] bg-background">
      <GroupRow
        title="Uang keluar masuk"
        :subtitle="`Setoran − penarikan, ${period}`"
        :value="formatChange(selisih.flow)"
        strong
      />
    </div>
    <div
      v-for="l in selisih.lines"
      :key="l.key"
      class="mt-2.5 overflow-hidden rounded-[14px] bg-background"
    >
      <GroupRow
        :title="l.label"
        :subtitle="l.detail"
        :value="formatChange(l.amount)"
        strong
        chevron
        @click="emit('open', l.txId)"
      />
      <GroupRow v-if="l.other" chevron @click="emit('open', l.other.txId)">
        <span class="text-label font-medium tracking-[-0.01em]">{{ l.other.label }}</span>
        <span class="text-note text-muted-foreground">{{ l.other.detail }}</span>
      </GroupRow>
    </div>
    <p class="mx-1 mb-0 mt-3 text-meta text-muted-foreground">
      {{
        selisih.lines.length
          ? 'Uang yang diganti, koreksi saldo, dan biaya transfer tidak dihitung, sama seperti di Statistik.'
          : 'Sama dengan uang yang keluar masuk, tidak ada yang perlu disesuaikan.'
      }}
    </p>
  </IosSheet>
</template>
