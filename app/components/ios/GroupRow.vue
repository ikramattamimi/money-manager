<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';

// Baris di dalam GroupedList: ikon opsional, judul + keterangan, nilai kanan,
// chevron. Jadi tautan kalau ada `to`, tombol kalau ada @click, selain itu div
// (mis. berisi saklar). Garis antarbaris selebar layar; `bare` = tanpa garis
// (daftar beranggota bulat seperti akun). Tekan = latar isian, tanpa skala.
const props = withDefaults(
  defineProps<{
    title?: string;
    subtitle?: string;
    value?: string;
    /** Nilai tebal hitam (nominal), bukan abu */
    strong?: boolean;
    valueTone?: 'inc' | 'exp';
    chevron?: boolean;
    to?: string;
    bare?: boolean;
  }>(),
  {
    title: '',
    subtitle: undefined,
    value: undefined,
    strong: false,
    valueTone: undefined,
    chevron: false,
    to: undefined,
    bare: false,
  },
);
const attrs = useAttrs();
const NuxtLink = resolveComponent('NuxtLink');

const tag = computed(() => (props.to ? NuxtLink : attrs.onClick ? 'button' : 'div'));
const interactive = computed(() => !!props.to || !!attrs.onClick);
</script>

<template>
  <component
    :is="tag"
    :to="to"
    :type="tag === 'button' ? 'button' : undefined"
    :class="[
      'ios-row flex min-h-[54px] w-full items-center gap-3 py-1.5 pl-[18px] text-left',
      chevron ? 'pr-3' : 'pr-[18px]',
      !bare && 'ios-row-line',
      interactive && 'ios-row-press',
    ]"
  >
    <slot name="icon" />
    <span class="flex min-w-0 flex-1 flex-col">
      <slot>
        <b class="truncate text-bar font-semibold leading-snug">{{ title }}</b>
        <span v-if="subtitle" class="truncate text-label leading-snug text-muted-foreground">{{
          subtitle
        }}</span>
      </slot>
    </span>
    <slot name="value">
      <span
        v-if="value"
        :class="[
          'shrink-0 whitespace-nowrap',
          strong || valueTone
            ? 'text-lg font-bold tracking-[-0.01em]'
            : 'text-body text-muted-foreground',
          valueTone === 'inc' && 'text-inc',
          valueTone === 'exp' && 'text-exp',
        ]"
        >{{ value }}</span
      >
    </slot>
    <slot name="end" />
    <ChevronRight
      v-if="chevron"
      class="size-[18px] shrink-0 text-muted-foreground"
      stroke-width="2.4"
      aria-hidden="true"
    />
  </component>
</template>

<style scoped>
.ios-row + .ios-row-line {
  border-top: 1px solid var(--sep);
}
.ios-row-press {
  transition: background-color 120ms ease;
}
.ios-row-press:active {
  background: var(--fill-press);
}
</style>
