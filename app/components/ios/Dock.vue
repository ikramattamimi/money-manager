<script setup lang="ts">
import { X } from '@lucide/vue';

// Panel bawah untuk papan angka, grid kategori/akun, dan kalender: satu bidang
// isian bersudut 30px, judul 19px tebal, tombol tutup di kanan. Hanya
// kemunculan pertama yang meluncur (280ms kurva drawer); ganti isi tanpa
// animasi karena dipakai puluhan kali sehari. Tingginya sama untuk semua isi
// supaya panel tidak melompat saat pindah langkah.
withDefaults(
  defineProps<{
    title: string;
    hint?: string;
    steps?: { count: number; active: number };
    /** Tinggi mengikuti isi (kalender), bukan setinggi papan angka */
    auto?: boolean;
    /** Bagian tetap dari lembar atau dialog: mengisi wadahnya, tidak menempel di layar */
    contained?: boolean;
    /** Tanpa judul: isinya punya tombol sendiri di atas (Simpan) */
    bare?: boolean;
    closable?: boolean;
  }>(),
  {
    hint: '',
    steps: undefined,
    auto: false,
    contained: false,
    bare: false,
    closable: true,
  },
);
const emit = defineEmits<{ close: [] }>();
</script>

<template>
  <div
    :class="[
      'ios-dock flex flex-col bg-[var(--kb-bg)]',
      contained
        ? 'min-h-0'
        : 'is-fixed fixed inset-x-0 bottom-0 z-[45] rounded-t-[30px] px-3 pb-[max(16px,calc(env(safe-area-inset-bottom,0px)+14px))] pt-2.5',
    ]"
    role="group"
    :aria-label="title"
  >
    <div
      :class="[
        'mx-auto flex min-h-0 w-full flex-col',
        contained ? 'flex-1' : 'max-w-[560px]',
        !contained && (auto ? 'max-h-[82dvh]' : 'dock-h'),
      ]"
    >
      <div v-if="!bare" class="flex h-[46px] shrink-0 items-center gap-2 pl-2.5 pr-0.5">
        <b class="shrink-0 text-[19px] font-extrabold leading-tight">{{ title }}</b>
        <span class="min-w-0 flex-1 truncate text-right text-body text-muted-foreground">{{
          hint
        }}</span>
        <span v-if="steps" class="flex items-center gap-1" aria-hidden="true">
          <i
            v-for="n in steps.count"
            :key="n"
            :class="[
              'block h-1.5 rounded-full',
              n - 1 === steps.active ? 'w-4 bg-foreground' : 'w-1.5 bg-track',
            ]"
          />
        </span>
        <slot name="actions" />
        <button
          v-if="closable"
          type="button"
          aria-label="Tutup panel"
          class="grid h-11 w-10 shrink-0 place-items-center rounded-full active:bg-[var(--kb-key-press)]"
          @click="emit('close')"
        >
          <X class="size-[22px]" stroke-width="2.2" aria-hidden="true" />
        </button>
      </div>
      <div
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-t-[20px] [scrollbar-width:none]"
      >
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.is-fixed {
  /* 52px per baris tombol; di layar pendek mengecil sampai 44px */
  --key-h: clamp(44px, calc((100dvh - 548px) / 5), 52px);
  animation: ios-up 280ms var(--ease-drawer);
}
/* Papan angka (5 baris + 4 jarak 7px) dengan tombol Simpan 52px dan jarak 12px di atasnya */
.dock-h {
  height: calc(5 * var(--key-h) + 28px + 52px + 12px + 4px);
}
@keyframes ios-up {
  from {
    transform: translateY(100%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .is-fixed {
    animation: none;
  }
}
</style>
