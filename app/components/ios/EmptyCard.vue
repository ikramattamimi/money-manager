<script setup lang="ts">
// Keadaan kosong: judul besar di tengah, penjelasan, dan aksi opsional di slot
// default.
defineProps<{ title: string; description?: string }>();
</script>

<template>
  <div class="flex flex-col items-center px-[18px] py-16 text-center">
    <b class="text-[26px] font-extrabold leading-tight tracking-[-0.01em]">{{ title }}</b>
    <p
      v-if="description"
      class="m-0 mt-1.5 max-w-[320px] text-bar leading-[1.4] text-muted-foreground"
    >
      {{ description }}
    </p>
    <div v-if="$slots.default" class="mt-5"><slot /></div>
  </div>
</template>
