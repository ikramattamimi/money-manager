<script setup lang="ts">
import EmptyCard from '@/components/ios/EmptyCard.vue';
import AccountDetail from '@/components/money/AccountDetail.vue';
import AccountsList from '@/components/money/AccountsList.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { usePickedAccount } from '@/features/accounts/usePickedAccount';

// Tab Akun. HP: daftar akun. Mulai 768px daftarnya sudah ada di kolom kiri
// (layouts/app.vue), jadi kolom kanan menampilkan rincian akun yang terakhir
// dibuka, atau akun pertama.
definePageMeta({ layout: 'app' });
useHead({ title: 'Akun' });

const { md } = useBreakpoint();
const { accounts } = useAccounts();
const { picked } = usePickedAccount();
</script>

<template>
  <AccountsList v-if="!md" />
  <AccountDetail v-else-if="picked" :id="picked.id" />
  <div v-else class="page-bleed pt-14">
    <EmptyCard
      v-if="!accounts.isPending.value"
      title="Rincian akun tampil di sini"
      description="Tambahkan akun dulu lewat tombol + di kiri."
    />
  </div>
</template>
