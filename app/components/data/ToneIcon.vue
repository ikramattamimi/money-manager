<script setup lang="ts">
import type { Component } from 'vue';
import { cn } from '@/lib/utils';
import { TONE_CLASS, type Tone } from './tone';

// Ikon akun dan pengaturan: garis tinta di lingkaran isian. Warna hanya untuk
// status (`tone` ok/warn/bad). `plain` = tanpa lingkaran, untuk baris menu.
const props = withDefaults(
  defineProps<{
    icon: Component;
    tone?: Tone;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    plain?: boolean;
    class?: string;
  }>(),
  { tone: 'neutral', size: 'md', plain: false, class: '' },
);

const SIZE = {
  xs: 'size-[22px] [&_svg]:size-3',
  sm: 'size-[34px] [&_svg]:size-[18px]',
  md: 'size-[38px] [&_svg]:size-[19px]',
  lg: 'size-11 [&_svg]:size-[22px]',
} as const;
const STATUS: Tone[] = ['ok', 'warn', 'bad'];
const color = computed(() =>
  STATUS.includes(props.tone) ? TONE_CLASS[props.tone] : 'bg-fill text-foreground',
);
</script>

<template>
  <span
    :class="
      cn(
        'grid shrink-0 place-items-center [&_svg]:stroke-[2.1]',
        plain
          ? 'w-[22px] text-foreground [&_svg]:size-[21px]'
          : ['rounded-full', color, SIZE[size]],
        props.class,
      )
    "
    aria-hidden="true"
  >
    <component :is="icon" />
  </span>
</template>
