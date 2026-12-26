<script setup lang="ts">
import SectionHeader from './SectionHeader.vue';

// Grup selebar header halaman dengan sudut lurus (semua ukuran); judul grup
// sejajar dengan isi kartu. Isinya GroupRow; garis pemisah digambar oleh baris
// itu sendiri.
withDefaults(defineProps<{ label?: string; aside?: string }>(), {
  label: undefined,
  aside: undefined,
});
</script>

<template>
  <section>
    <SectionHeader v-if="label" :label="label" :aside="aside">
      <template v-if="$slots.aside" #aside><slot name="aside" /></template>
    </SectionHeader>
    <div class="overflow-hidden bg-card">
      <slot />
    </div>
  </section>
</template>
