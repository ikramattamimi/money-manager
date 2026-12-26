<script setup lang="ts">
// Catatan yang sudah ada di buku, dihubungkan benang merah ke baris hasil baca
// di atasnya. `first` = benang mulai dari centang baris itu; catatan berikutnya
// menyambung dari paku sebelumnya. Tinggi baris tetap supaya benangnya pas.
withDefaults(defineProps<{ title: string; subtitle: string; amount: string; first?: boolean }>(), {
  first: false,
});
</script>

<template>
  <div class="relative flex h-[52px] items-center gap-3 px-[18px] text-muted-foreground">
    <svg
      class="absolute left-[18px] top-[-34px] h-[66px] w-[26px] md:top-[-37px] md:h-[69px]"
      viewBox="0 0 26 66"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        :d="first ? 'M13 17.5C3 30 23 41 13 59' : 'M13 12C3 25 23 39 13 59'"
        fill="none"
        stroke="var(--coin)"
        stroke-width="2.2"
      />
      <circle cx="13" cy="60" r="4.5" fill="var(--coin)" />
    </svg>
    <span class="w-[26px] shrink-0" />
    <span class="flex min-w-0 flex-1 flex-col">
      <b class="truncate text-bar font-semibold leading-snug">{{ title }}</b>
      <span class="truncate text-label leading-snug">{{ subtitle }}</span>
    </span>
    <b class="shrink-0 whitespace-nowrap text-[19px] font-bold tracking-[-0.01em]">{{ amount }}</b>
  </div>
</template>
