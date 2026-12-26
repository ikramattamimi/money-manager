<script setup lang="ts">
import IosButton from '@/components/ios/IosButton.vue';

// Tombol form catat: Simpan merah 54px dan Catat lagi; saat mengubah: Simpan
// perubahan, Salin, Hapus. `stacked` (HP) menaruh Salin dan Hapus di baris
// kedua; `raised` dipakai di atas panel isian supaya tombol abu tetap terlihat.
const props = defineProps<{
  mode: 'new' | 'edit' | 'adjust';
  canSave: boolean;
  stacked?: boolean;
  raised?: boolean;
}>();
const emit = defineEmits<{ again: []; copy: []; remove: [] }>();

const MAIN = 'h-[54px]! px-3! text-[18px]!';
const side = computed(() => [
  'px-2!',
  props.stacked && props.mode !== 'new' ? 'h-[50px]!' : 'h-[54px]!',
  props.raised ? 'bg-[var(--kb-key)]!' : 'bg-fill!',
]);
</script>

<template>
  <div
    :class="[
      'grid gap-[9px]',
      mode === 'new'
        ? 'grid-cols-[1.6fr_1fr]'
        : mode === 'edit' && (stacked ? 'grid-cols-2' : 'grid-cols-[1.9fr_1fr_1fr]'),
    ]"
  >
    <template v-if="mode === 'new'">
      <IosButton type="submit" :class="MAIN" :disabled="!canSave">Simpan</IosButton>
      <IosButton variant="gray" :class="side" :disabled="!canSave" @click="emit('again')"
        >Catat lagi</IosButton
      >
    </template>
    <template v-else>
      <IosButton
        v-if="mode === 'edit'"
        type="submit"
        :class="[MAIN, stacked ? 'col-span-2' : 'text-bar!']"
        :disabled="!canSave"
        >Simpan perubahan</IosButton
      >
      <IosButton v-if="mode === 'edit'" variant="gray" :class="side" @click="emit('copy')"
        >Salin</IosButton
      >
      <IosButton variant="gray" :class="[side, 'text-bad!']" @click="emit('remove')"
        >Hapus</IosButton
      >
    </template>
  </div>
</template>
