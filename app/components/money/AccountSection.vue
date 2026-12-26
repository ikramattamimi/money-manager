<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';

// Satu bagian di layar Akun yang bisa dilipat: garis tipis, judul 19px dan
// jumlahnya, lalu baris akun. Ketuk judul = lipat atau buka; chevron hanya
// tampil saat terlipat, supaya daftar yang terbuka tetap bersih.
defineProps<{ label: string; aside?: string }>();
const open = defineModel<boolean>('open', { default: true });
</script>

<template>
  <section class="border-t border-sep pb-1.5">
    <h2 class="m-0">
      <button
        type="button"
        class="flex w-full items-baseline justify-between gap-3 px-[18px] pb-[5px] pt-3.5 text-left active:opacity-60"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="flex min-w-0 items-center gap-1">
          <span class="truncate text-[19px] font-extrabold leading-tight">{{ label }}</span>
          <ChevronRight
            v-if="!open"
            class="size-[18px] shrink-0 text-muted-foreground"
            stroke-width="2.4"
            aria-hidden="true"
          />
        </span>
        <span v-if="aside" class="shrink-0 text-label font-semibold text-muted-foreground">{{
          aside
        }}</span>
      </button>
    </h2>
    <slot v-if="open" />
  </section>
</template>
