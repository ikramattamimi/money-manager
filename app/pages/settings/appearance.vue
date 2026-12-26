<script setup lang="ts">
import SettingsPage from '@/components/layout/SettingsPage.vue';
import AppearanceSettings from '@/components/settings/AppearanceSettings.vue';

definePageMeta({ layout: 'app' });
useHead({ title: 'Gaya & warna' });
</script>

<template>
  <SettingsPage title="Gaya & warna"><AppearanceSettings /></SettingsPage>
</template>
