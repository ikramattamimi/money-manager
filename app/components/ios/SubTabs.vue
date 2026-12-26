<script setup lang="ts" generic="T extends string">
// Sub-tab di bawah bar navigasi: teks abu, yang aktif jadi pil tinta. Area
// ketuk 44px walau pilnya 34px. Pindah sub-tab tanpa animasi (dipakai
// puluhan kali sehari).
defineProps<{ options: readonly { value: T; label: string }[]; label: string }>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div role="tablist" :aria-label="label" class="flex px-2.5">
    <!-- Lebar mengikuti panjang kata, supaya "Ringkasan" tidak berdesakan di HP kecil -->
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      role="tab"
      :aria-selected="model === o.value"
      :style="{ flex: `${o.label.length + 3} 1 0` }"
      class="group flex h-11 min-w-0 items-center text-label font-medium text-muted-foreground aria-selected:font-bold aria-selected:text-[var(--seg-ink)]"
      @click="model = o.value"
    >
      <span
        class="flex h-[34px] flex-1 items-center justify-center rounded-full group-active:bg-fill group-aria-selected:bg-[var(--seg-on)]"
        >{{ o.label }}</span
      >
    </button>
  </div>
</template>
