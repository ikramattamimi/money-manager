<script setup lang="ts">
// Dua kolom di bawah kepala layar lebar: daftar di kiri, rincian pilihannya di
// kanan (slot #side), dipisah satu garis. Di bawah `from` keduanya bertumpuk;
// pemakai yang menentukan apakah #side ditampilkan di sana. Kolom kanan
// menempel saat daftar kiri yang panjang digulir. Di kolom kanan Lainnya
// (budget) tempatnya tidak cukup untuk dua kolom, jadi selalu bertumpuk.
withDefaults(
  defineProps<{
    /** Lebar kolom kiri dan kanan (nilai grid) */
    left: string;
    right?: string;
    from?: 'md' | 'lg';
    line?: boolean;
    /** Langsung di bawah bar halaman: garis pemisahnya sampai dasar layar */
    full?: boolean;
  }>(),
  {
    right: 'minmax(0, 1fr)',
    from: 'md',
    line: true,
    full: false,
  },
);
const { pane } = usePane();
</script>

<template>
  <div
    :class="[
      'split',
      !pane && (from === 'lg' ? 'split-lg' : 'split-md'),
      line && 'border-t border-sep',
      full && 'split-full',
    ]"
    :style="{ '--cols': `${left} ${right}` }"
  >
    <div class="split-main min-w-0"><slot /></div>
    <div v-if="$slots.side" class="split-side min-w-0">
      <div class="split-stick"><slot name="side" /></div>
    </div>
  </div>
</template>

<style scoped>
.split-side {
  border-top: 1px solid var(--sep);
}
@media (min-width: 768px) {
  .split-main,
  .split-side {
    padding-inline: 18px;
  }
  .split-md {
    display: grid;
    grid-template-columns: var(--cols);
    min-height: 60dvh;
  }
  .split-md > .split-side {
    padding-left: 8px;
    border-top: 0;
    border-left: 1px solid var(--sep);
  }
  .split-md .split-stick {
    position: sticky;
    top: calc(env(safe-area-inset-top, 0px) + 68px);
  }
}
@media (min-width: 1024px) {
  .split-lg {
    display: grid;
    grid-template-columns: var(--cols);
    min-height: 60dvh;
  }
  .split-lg > .split-side {
    padding-left: 8px;
    border-top: 0;
    border-left: 1px solid var(--sep);
  }
  .split-lg .split-stick {
    position: sticky;
    top: calc(env(safe-area-inset-top, 0px) + 68px);
  }
}
/* 64px = tinggi NavBar di layar lebar */
@media (min-width: 768px) {
  .split-full.split-md {
    min-height: calc(100dvh - env(safe-area-inset-top, 0px) - 64px);
  }
}
@media (min-width: 1024px) {
  .split-full.split-lg {
    min-height: calc(100dvh - env(safe-area-inset-top, 0px) - 64px);
  }
}
</style>
