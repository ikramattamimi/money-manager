<script setup lang="ts">
// Bilah melayang di bawah daftar yang akan disimpan atau sedang dipilih:
// ringkasan di kiri, tombol di kanan (slot default), baris pilihan opsional di
// bawahnya (slot #more). Duduk di atas tab bar; `low` = halaman tanpa tab bar.
// Reduce Transparency: latar solid.
withDefaults(defineProps<{ low?: boolean }>(), { low: false });
</script>

<template>
  <div
    :class="[
      'save-bar sticky z-20 mx-3.5 mt-5 p-2',
      $slots.more ? 'rounded-[28px]' : 'rounded-[34px]',
      low
        ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+20px)]'
        : 'bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+100px)] xl:bottom-5',
    ]"
  >
    <div class="flex min-h-[52px] items-center gap-3 pl-4"><slot /></div>
    <div v-if="$slots.more" class="px-1 pb-1 pt-1"><slot name="more" /></div>
  </div>
</template>

<style scoped>
.save-bar {
  background: var(--glass-bar);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  border: 0.5px solid var(--glass-bar-line);
  box-shadow: var(--glass-bar-shadow);
}
@media (prefers-reduced-transparency: reduce) {
  .save-bar {
    background: var(--background);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
