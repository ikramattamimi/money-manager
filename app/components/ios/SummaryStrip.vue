<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';

// Tiga atau empat jumlah sebaris di bawah bar, rata kiri: Budget / Terpakai /
// Sisa, Setoran / Penarikan / Selisih / Saldo. Angka langsung berganti saat
// bulan berganti (tidak ikut bergeser bersama daftar). Kolom selalu sama lebar;
// ukuran angka mengikuti lebar wadahnya dan turun kalau ada nominal yang panjang. `action` = isian bisa
// diketuk (emit `select` dengan labelnya).
const props = defineProps<{
  items: readonly {
    label: string;
    value: string;
    tone?: 'inc' | 'exp' | 'ok' | 'bad';
    action?: boolean;
  }[];
}>();
defineEmits<{ select: [label: string] }>();
defineOptions({ inheritAttrs: false });
/** Seperempat layar iPhone memuat 9 angka 16px, sepertiganya 11 angka 18px */
const longest = computed(() => Math.max(0, ...props.items.map((i) => i.value.length)));
/** Empat nominal ratusan juta tidak muat sebaris di HP: jadi dua baris */
const wrap = computed(() => props.items.length === 4 && longest.value > 11);
const size = computed(() => {
  if (props.items.length < 4) return longest.value > 11 ? 'text-body @lg:text-lg' : 'text-lg';
  if (wrap.value) return 'text-lg';
  return longest.value > 9 ? 'text-note @lg:text-lg' : 'text-row @lg:text-lg';
});
const TONE = { inc: 'text-inc', exp: 'text-exp', ok: 'text-ok', bad: 'text-bad' } as const;
</script>

<template>
  <div class="@container">
    <div
      v-bind="$attrs"
      :class="[
        'grid gap-1.5 px-[18px] pb-2.5 pt-2',
        wrap ? 'grid-cols-2 @2xl:grid-cols-4' : items.length === 4 ? 'grid-cols-4' : 'grid-cols-3',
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
          'flex min-w-0 flex-col items-start text-left',
          // Area ketuk melebar sampai tepi strip tanpa mengubah tata letak
          i.action && 'relative after:absolute after:-inset-x-1 after:-inset-y-2 active:opacity-60',
        ]"
        @click="i.action && $emit('select', i.label)"
      >
        <small class="flex items-center gap-0.5 text-meta text-muted-foreground">
          {{ i.label }}
          <ChevronDown v-if="i.action" class="size-3" stroke-width="2.4" aria-hidden="true" />
        </small>
        <b
          :class="[
            'max-w-full truncate font-bold leading-snug tracking-[-0.01em]',
            size,
            i.tone && TONE[i.tone],
          ]"
          >{{ i.value }}</b
        >
      </component>
    </div>
  </div>
</template>
