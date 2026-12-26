<script setup lang="ts">
// Judul bagian: 19px tebal di kiri, keterangan atau tautan abu di kanan
// (`aside` atau slot #aside). `quiet` = judul kecil abu untuk menu panjang.
withDefaults(defineProps<{ label: string; aside?: string; quiet?: boolean }>(), {
  aside: undefined,
  quiet: false,
});
</script>

<template>
  <div
    :class="[
      'flex items-baseline justify-between gap-3 px-[18px] text-label font-semibold text-muted-foreground',
      quiet ? 'pb-1 pt-3' : 'pb-[5px] pt-3.5',
    ]"
  >
    <h2
      :class="[
        'm-0 min-w-0 truncate',
        quiet ? 'text-body font-bold' : 'text-[19px] font-extrabold leading-tight text-foreground',
      ]"
    >
      {{ label }}
    </h2>
    <slot name="aside">
      <span v-if="aside" class="shrink-0">{{ aside }}</span>
    </slot>
  </div>
</template>
