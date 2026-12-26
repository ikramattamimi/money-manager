<script setup lang="ts">
// Keadaan kosong (mockup .empty): kartu selebar halaman dengan judul, penjelasan,
// dan aksi opsional di slot default.
defineProps<{ title: string; description?: string }>();
</script>

<template>
  <div class="my-6 flex flex-col items-center gap-2 bg-card px-[18px] py-7 text-center">
    <b class="text-xl font-extrabold leading-tight">{{ title }}</b>
    <p v-if="description" class="m-0 text-label text-muted-foreground">{{ description }}</p>
    <slot />
  </div>
</template>
