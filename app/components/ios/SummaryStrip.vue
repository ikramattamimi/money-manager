<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';

// Ringkasan tiga kolom di bawah bar (mockup .strip): Pemasukan / Pengeluaran /
// Total, Aset / Liabilitas / Total, dst. Angka langsung berganti saat bulan
// berganti (tidak ikut bergeser bersama daftar). `dense` = angka seukuran
// total per hari (DayGroup), untuk strip di atas daftar transaksi yang
// memakai nominal penuh. Empat isian: lebar kolom mengikuti nominalnya dan
// angkanya sedikit lebih kecil di HP. `action` = isian bisa diketuk (emit
// `select` dengan labelnya).
withDefaults(
  defineProps<{
    items: readonly {
      label: string;
      value: string;
      tone?: 'inc' | 'exp' | 'ok';
      action?: boolean;
    }[];
    dense?: boolean;
  }>(),
  { dense: false },
);
defineEmits<{ select: [label: string] }>();
const TONE = { inc: 'text-inc', exp: 'text-exp', ok: 'text-ok' } as const;
</script>

<template>
  <div
    :class="[
      'bg-card pb-2.5 pt-2 shadow-[0_0.5px_0_var(--sep)]',
      items.length === 4
        ? 'flex justify-between gap-x-2 px-3 md:grid md:grid-cols-4'
        : 'grid grid-cols-3 px-2',
    ]"
    role="group"
  >
    <component
      :is="i.action ? 'button' : 'div'"
      v-for="i in items"
      :key="i.label"
      :type="i.action ? 'button' : undefined"
      :aria-haspopup="i.action ? 'dialog' : undefined"
      :class="[
        'flex min-w-0 flex-col items-center gap-0.5',
        // Area ketuk melebar sampai tepi strip tanpa mengubah tata letak
        i.action && 'relative after:absolute after:-inset-x-1 after:-inset-y-2 active:opacity-60',
      ]"
      @click="i.action && $emit('select', i.label)"
    >
      <small class="flex items-center gap-0.5 text-2xs font-medium text-muted-foreground">
        {{ i.label }}
        <ChevronDown v-if="i.action" class="size-3" stroke-width="2.4" aria-hidden="true" />
      </small>
      <b
        :class="[
          'max-w-full truncate',
          items.length === 4 && 'max-md:text-note!',
          dense ? 'text-amount font-semibold' : 'text-body font-bold tracking-[-0.01em]',
          i.tone && TONE[i.tone],
        ]"
        >{{ i.value }}</b
      >
    </component>
  </div>
</template>
