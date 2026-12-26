<script setup lang="ts">
import SectionHeader from '@/components/ios/SectionHeader.vue';
import { formGroup } from '@/components/money/formStyles';

// Grup isian form: baris melebar ke tepi halaman (FormPage) atau tepi dialog,
// dipisah garis tipis tanpa kotak. `foot` = keterangan kecil di bawah grup.
withDefaults(defineProps<{ label?: string; foot?: string; page?: boolean }>(), {
  label: undefined,
  foot: undefined,
  page: false,
});
</script>

<template>
  <section>
    <SectionHeader v-if="label" :label="label" class="px-[var(--form-text,0px)]! pt-1!" />
    <div :class="formGroup(page)">
      <slot />
    </div>
    <p
      v-if="foot || $slots.foot"
      class="mx-[var(--form-text,0px)] mb-0 mt-2 text-meta leading-[1.45] text-muted-foreground"
    >
      <slot name="foot">{{ foot }}</slot>
    </p>
  </section>
</template>
