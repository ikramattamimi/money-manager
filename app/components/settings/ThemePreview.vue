<script setup lang="ts">
// Layar app dalam ukuran mini untuk pilihan tema. `data-theme` membuat gambar
// ini memakai token temanya sendiri, apa pun tema app yang sedang aktif.
defineProps<{ theme: 'light' | 'dark' }>();

/** Tinggi pinggiran topi di titik x, miring 4 derajat seperti di kepala layar */
const brim = (x: number) => 56 - (x - 72) * Math.tan((4 * Math.PI) / 180);
const LINE = `M-2 ${brim(-2)}L98 ${brim(98)}`;
const ABOVE = `M0 0H96V${brim(96)}L0 ${brim(0)}Z`;
const ROWS = [
  { y: 80, tone: 'r1' },
  { y: 98, tone: 'r2' },
  { y: 116, tone: 'r1' },
] as const;
</script>

<template>
  <svg
    :data-theme="theme"
    viewBox="0 0 96 150"
    width="96"
    height="150"
    class="block"
    aria-hidden="true"
  >
    <rect width="96" height="150" fill="var(--background)" />
    <circle cx="72" cy="55" r="14" fill="var(--coin)" />
    <circle cx="77" cy="63" r="2.6" fill="var(--background)" />
    <path :d="ABOVE" fill="var(--background)" />
    <path :d="LINE" stroke="var(--hat)" stroke-width="4" />
    <path d="M63 53L65 41Q72 38 79 41L82 52Z" fill="var(--hat)" />
    <rect x="10" y="36" width="36" height="9" rx="3" fill="var(--foreground)" />
    <g v-for="r in ROWS" :key="r.y">
      <circle cx="15" :cy="r.y" r="5" :fill="`var(--${r.tone})`" />
      <rect x="25" :y="r.y - 3" width="32" height="6" rx="3" fill="var(--border)" />
      <rect x="68" :y="r.y - 3" width="18" height="6" rx="3" fill="var(--muted-foreground)" />
    </g>
  </svg>
</template>
