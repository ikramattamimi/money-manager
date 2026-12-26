<script setup lang="ts">
import { Check } from '@lucide/vue';

// Centang bulat: isi tinta = dipilih, garis = belum. `linked` = garis merah,
// ujung benang ke catatan lain yang mungkin sama. `done` = abu, hanya dibaca.
withDefaults(defineProps<{ on?: boolean; linked?: boolean; done?: boolean }>(), {
  on: false,
  linked: false,
  done: false,
});
</script>

<template>
  <span
    :class="[
      'grid size-[26px] shrink-0 place-items-center rounded-full',
      done
        ? 'bg-fill-2 text-muted-foreground'
        : on
          ? 'bg-foreground text-background'
          : linked
            ? 'border-2 border-coin'
            : 'border-2 border-muted-foreground',
    ]"
    aria-hidden="true"
  >
    <Check v-if="on || done" class="size-[15px]" stroke-width="3.4" />
  </span>
</template>
