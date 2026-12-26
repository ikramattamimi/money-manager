<script setup lang="ts">
import SectionHeader from './SectionHeader.vue';

// Satu bagian di halaman: judul lalu baris-baris selebar layar. Antarbagian
// dipisah satu garis; bagian pertama di bawah bar tanpa garis. Isinya GroupRow;
// garis antarbaris digambar oleh baris itu sendiri.
withDefaults(defineProps<{ label?: string; aside?: string; quiet?: boolean }>(), {
  label: undefined,
  aside: undefined,
  quiet: false,
});
</script>

<template>
  <section :class="['group-list pb-1.5', quiet && 'is-quiet']">
    <SectionHeader v-if="label" :label="label" :aside="aside" :quiet="quiet">
      <template v-if="$slots.aside" #aside><slot name="aside" /></template>
    </SectionHeader>
    <slot />
  </section>
</template>

<style scoped>
.group-list:not(.is-quiet) {
  border-top: 1px solid var(--sep);
}
.group-list:first-child,
:global(header + .group-list) {
  border-top: 0;
}
</style>
