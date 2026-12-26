<script setup lang="ts">
import AccountDetail from '@/components/money/AccountDetail.vue';
import { useAccounts } from '@/features/accounts/useAccounts';

// Rincian akun sebagai halaman sendiri: dari daftar akun di HP, dan dari tautan
// di layar lain di semua ukuran. Mulai iPad daftar akun membukanya di sebelah.
definePageMeta({ layout: 'app' });

const route = useRoute();
const id = computed(() => String(route.params.id));
const { name } = useAccounts();
useHead({ title: () => name(id.value) || 'Akun' });
</script>

<template>
  <AccountDetail :id="id" />
</template>
