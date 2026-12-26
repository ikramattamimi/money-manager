<script setup lang="ts">
// Sedang membaca: kertas di dalam map diperiksa dengan kaca pembesar yang
// bergerak pelan. Yang terlihat di lensa adalah kertas yang sama, diperbesar,
// jadi isinya selalu foto yang diunggah. File tanpa gambar (PDF, Excel) tampil
// sebagai kertas dengan nama filenya. Bingkai lensa selalu tinta gelap supaya
// terlihat di atas kertas, juga di mode gelap. Reduce Motion: lensa diam.
withDefaults(defineProps<{ photo?: string; name?: string }>(), { photo: '', name: '' });
const LINES = [92, 74, 84, 58, 80, 66, 88, 48];
</script>

<template>
  <div class="relative h-[372px] w-[330px]" aria-hidden="true">
    <svg class="absolute inset-0" width="330" height="372" viewBox="36 140 330 372">
      <path
        d="M36 208a18 18 0 0 1 18-18h92a18 18 0 0 1 14 6l12 14h164a18 18 0 0 1 18 18v262a18 18 0 0 1-18 18H54a18 18 0 0 1-18-18Z"
        fill="var(--folder-back)"
      />
    </svg>
    <div class="rd-paper left-[46px] top-[10px] rotate-[-3deg] shadow-[var(--paper-shadow)]">
      <img v-if="photo" :src="photo" alt="" class="size-full object-cover object-top" />
      <div v-else class="flex flex-col gap-3 px-5 pt-8">
        <b class="mb-1 truncate text-center text-body font-extrabold">{{ name }}</b>
        <i v-for="(w, i) in LINES" :key="i" class="rd-line" :style="{ width: `${w}%` }" />
      </div>
    </div>
    <svg class="absolute inset-0" width="330" height="372" viewBox="36 140 330 372">
      <path d="M36 432H354V490a18 18 0 0 1-18 18H54a18 18 0 0 1-18-18Z" fill="var(--folder)" />
    </svg>
    <div class="rd-glass absolute inset-0">
      <svg class="absolute inset-0 overflow-visible" width="330" height="372">
        <path
          d="M268 278L316 326"
          stroke="var(--paper-ink)"
          stroke-width="22"
          stroke-linecap="round"
        />
      </svg>
      <div
        class="absolute left-[125px] top-[135px] size-[170px] overflow-hidden rounded-full border-[10px] border-[var(--paper-ink)] bg-[var(--paper)]"
      >
        <div class="rd-under absolute left-[-89px] top-[-135px]">
          <div class="rd-zoom h-[310px] w-[226px]">
            <div class="rd-paper rotate-[-3deg]">
              <img v-if="photo" :src="photo" alt="" class="size-full object-cover object-top" />
              <div v-else class="flex flex-col gap-3 px-5 pt-8">
                <b class="mb-1 truncate text-center text-body font-extrabold">{{ name }}</b>
                <i v-for="(w, i) in LINES" :key="i" class="rd-line" :style="{ width: `${w}%` }" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rd-paper {
  position: absolute;
  width: 226px;
  height: 310px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--paper);
  color: var(--paper-ink);
}
.rd-line {
  height: 7px;
  border-radius: 4px;
  background: var(--paper-line);
}
/* Titik tengah lensa di koordinat kertas; isi lensa bergeser 1,9x berlawanan
   arah lensa supaya tepat bagian kertas di bawahnya yang diperbesar */
.rd-zoom {
  transform: scale(1.9);
  transform-origin: 164px 210px;
}
.rd-glass {
  animation: rd-glass 4.4s ease-in-out infinite alternate;
}
.rd-under {
  animation: rd-under 4.4s ease-in-out infinite alternate;
}
@keyframes rd-glass {
  to {
    transform: translate(-92px, -86px);
  }
}
@keyframes rd-under {
  to {
    transform: translate(174.8px, 163.4px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .rd-glass,
  .rd-under {
    animation: none;
  }
}
</style>
