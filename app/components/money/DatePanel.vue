<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import WheelPicker from '@/components/ios/WheelPicker.vue';
import { mondayOffset } from '@/features/transactions/grouping';
import { addMonths, daysInMonth, jakartaParts, MONTHS_SHORT } from '@/lib/time';

// Isi panel tanggal & jam: kalender bulan dengan ‹ ›, pil Kemarin / Hari ini,
// roda jam & menit (seperti alarm), dan pil jam cepat. Memilih tanggal langsung
// mengubah form; tidak menutup panel supaya jam bisa diatur juga.
const date = defineModel<string>('date', { required: true });
const time = defineModel<string>('time', { required: true });

const pad = (n: number) => String(n).padStart(2, '0');
const now = jakartaParts(new Date());
const today = `${now.year}-${pad(now.month)}-${pad(now.day)}`;
const yesterday = (() => {
  const t = new Date(Date.UTC(now.year, now.month - 1, now.day - 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
})();

const shown = ref({ year: Number(date.value.slice(0, 4)), month: Number(date.value.slice(5, 7)) });
watch(date, (d) => (shown.value = { year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)) }));
const shift = (n: number) => (shown.value = addMonths(shown.value.year, shown.value.month, n));

const days = computed(() =>
  Array.from({ length: daysInMonth(shown.value.year, shown.value.month) }, (_, i) => {
    const key = `${shown.value.year}-${pad(shown.value.month)}-${pad(i + 1)}`;
    return { key, n: i + 1 };
  }),
);
const blanks = computed(() => mondayOffset(days.value[0]!.key));

// Jam & menit diatur dengan roda gulir seperti alarm (per menit)
const hour = computed({
  get: () => Number(time.value.slice(0, 2)),
  set: (h: number) => (time.value = `${pad(h)}:${time.value.slice(3, 5)}`),
});
const minute = computed({
  get: () => Number(time.value.slice(3, 5)),
  set: (m: number) => (time.value = `${time.value.slice(0, 2)}:${pad(m)}`),
});
const QUICK = ['07:00', '12:00', '15:00', '18:00', '21:00'];
const label = (t: string) => t.replace(':', '.');

const NAV =
  'grid h-11 w-10 shrink-0 place-items-center rounded-full active:bg-[var(--kb-key-press)]';
const chip = (on: boolean) => [
  'h-9 shrink-0 rounded-full px-2.5 text-label font-semibold active:scale-95',
  on ? 'bg-foreground text-background' : 'bg-[var(--kb-key)]',
];
</script>

<template>
  <div class="px-1 pb-1">
    <div class="flex items-center gap-1 pb-1">
      <button type="button" aria-label="Bulan sebelumnya" :class="NAV" @click="shift(-1)">
        <ChevronLeft class="size-5" stroke-width="2.4" aria-hidden="true" />
      </button>
      <b class="min-w-0 flex-1 truncate text-bar font-bold"
        >{{ MONTHS_SHORT[shown.month - 1] }} {{ shown.year }}</b
      >
      <button type="button" :class="chip(date === yesterday)" @click="date = yesterday">
        Kemarin
      </button>
      <button type="button" :class="chip(date === today)" @click="date = today">Hari ini</button>
      <button type="button" aria-label="Bulan berikutnya" :class="NAV" @click="shift(1)">
        <ChevronRight class="size-5" stroke-width="2.4" aria-hidden="true" />
      </button>
    </div>
    <div class="grid grid-cols-7 gap-0.5">
      <span
        v-for="h in ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']"
        :key="h"
        class="pb-1 text-center text-note font-medium text-muted-foreground"
        >{{ h }}</span
      >
      <span v-for="n in blanks" :key="`b${n}`" />
      <button
        v-for="d in days"
        :key="d.key"
        type="button"
        :aria-pressed="d.key === date"
        :aria-current="d.key === today ? 'date' : undefined"
        :class="[
          'mx-auto h-9 w-full max-w-11 rounded-full text-center text-bar font-semibold',
          d.key === date
            ? 'bg-foreground text-background'
            : d.key === today
              ? 'ring-2 ring-inset ring-foreground'
              : 'active:bg-[var(--kb-key-press)]',
        ]"
        @click="date = d.key"
      >
        {{ d.n }}
      </button>
    </div>
    <div class="mt-2 flex items-center gap-3 border-t border-[var(--kb-head-line)] pt-2">
      <div class="min-w-0 flex-1">
        <b class="text-body font-bold">Jam</b>
        <div class="flex flex-wrap gap-1.5 pt-1.5">
          <button
            v-for="t in QUICK"
            :key="t"
            type="button"
            :class="chip(time === t)"
            @click="time = t"
          >
            {{ label(t) }}
          </button>
        </div>
      </div>
      <!-- Roda jam : menit; pita di belakang menandai baris terpilih -->
      <div class="relative flex shrink-0 items-center px-1.5">
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-1/2 h-[38px] -translate-y-1/2 rounded-full bg-[var(--kb-key)]"
        />
        <WheelPicker v-model="hour" :count="24" label="Jam" class="relative w-12" />
        <b class="relative pb-0.5 text-[21px] font-semibold" aria-hidden="true">:</b>
        <WheelPicker v-model="minute" :count="60" label="Menit" class="relative w-12" />
      </div>
    </div>
  </div>
</template>
