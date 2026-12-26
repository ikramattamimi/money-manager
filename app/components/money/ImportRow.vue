<script setup lang="ts">
import CheckDot from '@/components/data/CheckDot.vue';
import { createVelocityTracker, project, rubber } from '@/lib/gesture';

// Baris hasil baca (mutasi atau struk): ketuk = lembar
// kategori, geser kiri = lewati (geser lagi = pakai). Lingkaran centang di
// kiri = ikut disimpan, bisa diketuk (untuk keyboard/pembaca layar). Di sini
// baris boleh digeser karena layar impor tidak punya geser-bulan.
// Gestur: arah dikunci setelah 10px, baris ikut jari 1:1 (transform langsung),
// lepas memakai proyeksi momentum > 40% lebar aksi, lalu kembali 260ms.
const props = defineProps<{
  title: string;
  subtitle: string;
  amount: string;
  direction: 'in' | 'out';
  included: boolean;
  selecting?: boolean;
  selected?: boolean;
  warn?: boolean;
  /** Mungkin sama dengan catatan di bawahnya: centangnya jadi ujung benang merah */
  linked?: boolean;
  /** Baris tercatat: hanya dibaca */
  readonly?: boolean;
}>();
const emit = defineEmits<{ open: []; toggle: [] }>();

const ACTION = 96;
const EDGE = 24;
const row = ref<HTMLElement>();
const bg = ref<HTMLElement>();
let pointer: number | null = null;
let startX = 0;
let startY = 0;
let x = 0;
let mode: 'idle' | 'h' | 'v' = 'idle';
let moved = false;
const tracker = createVelocityTracker();

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function paint(value: number, animate = false) {
  const el = row.value;
  if (!el) return;
  el.style.transition = animate && !reduceMotion() ? 'transform 260ms var(--ease-out)' : 'none';
  el.style.transform = value ? `translateX(${value}px)` : '';
  if (bg.value) bg.value.style.opacity = String(Math.min(1, Math.abs(value) / 40));
}

function down(event: PointerEvent) {
  if (props.readonly || props.selecting || pointer !== null || event.button !== 0) return;
  if (event.clientX < EDGE) return; // tepi kiri milik geser-kembali
  pointer = event.pointerId;
  startX = event.clientX;
  startY = event.clientY;
  mode = 'idle';
  moved = false;
  x = 0;
  tracker.reset(0);
}

function move(event: PointerEvent) {
  if (event.pointerId !== pointer) return;
  const dx = event.clientX - startX;
  const dy = event.clientY - startY;
  if (mode === 'idle') {
    if (Math.hypot(dx, dy) < 10) return;
    mode = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    if (mode === 'v') {
      pointer = null;
      return;
    }
    moved = true;
    try {
      row.value?.setPointerCapture(event.pointerId);
    } catch {
      // pointer sintetis
    }
  }
  // Ke kiri 1:1 sampai lebar aksi lalu rubber-band; ke kanan selalu berat
  x = dx < -ACTION ? -ACTION + rubber(dx + ACTION, ACTION) : dx > 0 ? rubber(dx, ACTION) : dx;
  tracker.add(x);
  paint(x);
}

function up(event: PointerEvent) {
  if (event.pointerId !== pointer) return;
  pointer = null;
  if (mode !== 'h') return;
  const v = tracker.velocity() * 1000;
  const end = x + project(v, 0.99);
  // Jari berbalik ke kanan saat dilepas = batal
  if (end < -ACTION * 0.4 && v <= 0) emit('toggle');
  paint(0, true);
}

function click(event: MouseEvent) {
  if (moved) {
    moved = false;
    event.preventDefault();
    return;
  }
  if (!props.readonly) emit('open');
}
</script>

<template>
  <div class="relative overflow-hidden">
    <span
      ref="bg"
      class="absolute inset-0 flex items-center justify-end bg-fill-2 pr-[18px] text-body font-bold opacity-0"
      aria-hidden="true"
      >{{ included ? 'Lewati' : 'Pakai' }}</span
    >
    <div
      ref="row"
      class="relative flex h-[60px] touch-pan-y md:h-[66px] items-center gap-3 bg-background px-[18px]"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <button
        type="button"
        :disabled="readonly"
        :aria-pressed="selecting ? selected : included"
        :aria-label="
          selecting
            ? `Pilih ${title}`
            : included
              ? `Lewati ${title}, tidak disimpan`
              : `Pakai ${title}, ikut disimpan`
        "
        class="-m-[9px] grid size-11 shrink-0 place-items-center"
        @click="selecting ? emit('open') : emit('toggle')"
      >
        <CheckDot
          :on="selecting ? selected : included"
          :linked="linked && !selecting"
          :done="readonly"
        />
      </button>
      <button
        type="button"
        :disabled="readonly"
        :class="[
          'flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default',
          !included && !selecting && !linked && 'opacity-55',
        ]"
        @click="click"
      >
        <span class="flex min-w-0 flex-1 flex-col">
          <b class="truncate text-bar font-semibold leading-snug">{{ title }}</b>
          <span
            :class="[
              'truncate text-label leading-snug',
              warn ? 'text-warn' : 'text-muted-foreground',
            ]"
            >{{ subtitle }}</span
          >
        </span>
        <b
          :class="[
            'shrink-0 whitespace-nowrap text-[19px] font-bold tracking-[-0.01em]',
            direction === 'in' && 'text-inc',
          ]"
          >{{ direction === 'in' ? '+' : '' }}{{ amount }}</b
        >
      </button>
    </div>
  </div>
</template>
