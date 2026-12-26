<script setup lang="ts">
import type { Component } from 'vue';
import ReadingFolder from './ReadingFolder.vue';

// Tahap impor satu layar: pilih file (ikon besar), membaca (map dan kaca
// pembesar), menyimpan (bar progres), selesai (centang yang digambar sekali:
// 460ms + 380ms). Server tidak melaporkan progres, jadi bar merayap pelan ke
// 90% dan penuh saat selesai. Reduce Motion: centang langsung tampil.
withDefaults(
  defineProps<{
    state: 'pick' | 'reading' | 'saving' | 'done';
    title: string;
    text?: string;
    icon?: Component;
    /** Membaca: foto yang diperiksa, atau nama file kalau bukan gambar */
    photo?: string;
    name?: string;
  }>(),
  { text: '', icon: undefined, photo: '', name: '' },
);
</script>

<template>
  <section
    :class="[
      'mx-auto flex max-w-[440px] flex-col items-center gap-2.5 px-6 pb-6 text-center',
      state === 'reading' ? 'pt-6 md:pt-14' : 'pt-14 md:pt-24',
    ]"
    :aria-live="state === 'pick' ? undefined : 'polite'"
    :aria-busy="state === 'reading' || state === 'saving' || undefined"
  >
    <span
      v-if="state === 'pick' && icon"
      class="mb-1 grid size-[72px] place-items-center rounded-full bg-fill [&_svg]:size-8"
      aria-hidden="true"
    >
      <component :is="icon" stroke-width="2" />
    </span>
    <ReadingFolder
      v-else-if="state === 'reading'"
      :photo="photo"
      :name="name"
      class="mb-6 max-[359px]:-mx-6"
    />
    <span
      v-else-if="state === 'done'"
      class="imp-ok mb-1 grid size-[76px] place-items-center rounded-full bg-foreground text-background"
      aria-hidden="true"
    >
      <svg
        width="36"
        height="36"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path class="imp-check" d="M5 12.5 10 17.5 19 7" />
      </svg>
    </span>

    <b class="text-[28px] font-extrabold leading-[1.15] tracking-[-0.01em]">{{ title }}</b>
    <div
      v-if="state === 'saving'"
      class="my-2 h-2 w-full overflow-hidden rounded-full bg-fill-2"
      role="progressbar"
      :aria-label="title"
    >
      <i class="imp-prog block h-full rounded-full bg-foreground" />
    </div>
    <p v-if="text" class="m-0 max-w-[330px] text-bar leading-[1.4] text-muted-foreground">
      {{ text }}
    </p>
    <slot />
  </section>
</template>

<style scoped>
.imp-ok {
  animation: imp-pop 460ms var(--ease-spring);
}
.imp-check {
  stroke-dasharray: 30;
  stroke-dashoffset: 30;
  animation: imp-draw 380ms 180ms var(--ease-out) forwards;
}
.imp-prog {
  transform-origin: left center;
  transform: scaleX(0.9);
  transition: transform 9s var(--ease-out);
}
@starting-style {
  .imp-prog {
    transform: scaleX(0.04);
  }
}
@keyframes imp-pop {
  from {
    transform: scale(0.86);
    opacity: 0;
  }
}
@keyframes imp-draw {
  to {
    stroke-dashoffset: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  /* Animasi keyframe dimatikan global; centang harus tetap terlihat */
  .imp-check {
    stroke-dashoffset: 0;
  }
  .imp-prog {
    transition: none;
  }
}
</style>
