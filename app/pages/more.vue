<script setup lang="ts">
import MoreMenu from '@/components/layout/MoreMenu.vue';
import NavBar from '@/components/ios/NavBar.vue';
import AppearanceSettings from '@/components/settings/AppearanceSettings.vue';

// Lainnya. HP: menu pengaturan. Mulai 768px menunya sudah ada di kolom kiri
// (layouts/app.vue), jadi kolom kanan langsung menampilkan Gaya & warna.
definePageMeta({ layout: 'app' });
useHead({ title: 'Lainnya' });

const { md } = useBreakpoint();
</script>

<template>
  <div class="page-bleed">
    <template v-if="md">
      <NavBar title="Gaya & warna" line />
      <AppearanceSettings />
    </template>
    <template v-else>
      <NavBar title="Lainnya" />
      <MoreMenu class="pb-6" />
    </template>
  </div>
</template>
