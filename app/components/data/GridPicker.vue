<script setup lang="ts">
import type { Component } from 'vue';
import ChoiceGrid from '@/components/money/ChoiceGrid.vue';
import type { Tone } from './tone';

export interface GridItem {
  id: string;
  label: string;
  icon?: Component;
  tone?: Tone;
  /** Keterangan kecil di bawah nama, mis. "umum" atau "diarsipkan" */
  hint?: string;
  disabled?: boolean;
  /** Ada isi = petak ini membuka anaknya di baris bawahnya, bukan dipilih */
  children?: GridItem[];
}

// Grid pilihan kategori/akun di dalam halaman atau dialog (Cari, ubah banyak):
// petak yang sama dengan panel form catat, di atas bidang isian.
defineProps<{ items: GridItem[]; modelValue: string; label: string }>();
const emit = defineEmits<{ select: [id: string] }>();
</script>

<template>
  <ChoiceGrid
    :items="items"
    :model-value="modelValue"
    :label="label"
    class="bg-[var(--kb-bg)] p-2!"
    @select="(id) => emit('select', id)"
  />
</template>
