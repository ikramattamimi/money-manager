<script setup lang="ts">
import Toaster from '@/components/base/Toaster.vue';
import IosAlert from '@/components/ios/IosAlert.vue';

// Halaman form di HP (mockup .form): masuk dari bawah lewat plugin
// page-transition (320ms), keluar ke bawah 200ms. Bar atas: "Batal" di kiri,
// judul di tengah, slot #action di kanan. Tidak bisa digeser dari tepi karena
// bukan halaman rincian. Tombol aksi form menempel di bawah
// (kelas .form-page-actions). Grup baris melebar ke tepi (-mx-3.5); --form-text
// menyejajarkan judul dan keterangannya dengan isi baris (14px + 4px = 18px). Dipakai dengan definePageMeta({ layout: false }).
defineProps<{ title: string; titleId: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <div data-page-stage class="flex min-h-dvh flex-col bg-background">
    <header class="sticky top-0 z-30 bg-background pt-[env(safe-area-inset-top,0px)]">
      <div class="grid h-[50px] grid-cols-[1fr_auto_1fr] items-center">
        <button
          type="button"
          class="h-11 justify-self-start px-[18px] text-bar font-medium active:opacity-50"
          @click="emit('back')"
        >
          Batal
        </button>
        <h1 :id="titleId" class="m-0 truncate text-[19px] font-bold leading-tight">
          {{ title }}
        </h1>
        <div class="flex justify-self-end">
          <slot name="action" />
        </div>
      </div>
    </header>

    <main class="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-3.5 pt-3.5 [--form-text:4px]">
      <slot />
    </main>
    <Toaster />
    <IosAlert />
  </div>
</template>
