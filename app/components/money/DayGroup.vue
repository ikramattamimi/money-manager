<script setup lang="ts">
import { dayParts } from '@/features/transactions/grouping';
import { formatPlain } from '@/lib/format';
import { MONTHS_LONG, MONTHS_SHORT } from '@/lib/time';

// Satu hari di daftar transaksi: "Sabtu 26" (Minggu merah), lalu masuk dan
// keluar hari itu. Kepala bisa diketuk untuk mencatat di tanggal itu
// (`addable`). `month` = tulis bulannya juga, untuk daftar yang melewati lebih
// dari satu bulan. Lebar daftar diukur dari sini (@container): dari 768px
// TxRow menjadi baris tabel.
const props = withDefaults(
  defineProps<{
    dayKey: string;
    income: number;
    expense: number;
    addable?: boolean;
    month?: boolean;
  }>(),
  { addable: false, month: false },
);
const emit = defineEmits<{ add: [] }>();

const parts = computed(() => dayParts(props.dayKey));
const monthIndex = computed(() => Number(props.dayKey.slice(5, 7)) - 1);
const longLabel = computed(
  () =>
    `${parts.value.weekdayLong}, ${parts.value.num} ${MONTHS_LONG[monthIndex.value]} ${props.dayKey.slice(0, 4)}`,
);
/** "Sabtu 26", "Sabtu 26 Des"; tahun hanya ditulis kalau bukan tahun ini */
const heading = computed(() => {
  const { weekdayLong, num, monthYear } = parts.value;
  if (!props.month) return `${weekdayLong} ${num}`;
  const thisYear = props.dayKey.slice(0, 4) === String(new Date().getFullYear());
  return `${weekdayLong} ${num} ${thisYear ? MONTHS_SHORT[monthIndex.value] : monthYear}`;
});
</script>

<template>
  <section
    :id="`day-${dayKey}`"
    class="@container scroll-mt-[calc(env(safe-area-inset-top,0px)+106px)] border-t border-sep pb-1.5"
    :aria-label="longLabel"
  >
    <component
      :is="addable ? 'button' : 'div'"
      :type="addable ? 'button' : undefined"
      :aria-label="addable ? `Catat transaksi di ${longLabel}` : undefined"
      :class="[
        'flex h-11 w-full items-center gap-2.5 px-[18px] pt-1 text-left text-label font-semibold @3xl:h-12 @3xl:gap-4 @3xl:px-9 @3xl:text-body',
        addable && 'transition-[background-color] duration-[120ms] active:bg-fill-press',
      ]"
      @click="addable && emit('add')"
    >
      <span
        :class="[
          'min-w-0 flex-1 truncate text-[19px] font-extrabold @3xl:text-xl',
          parts.sunday && 'text-bad',
        ]"
        >{{ heading }}</span
      >
      <span v-if="income" class="text-inc">+{{ formatPlain(income) }}</span>
      <span v-if="expense" class="text-muted-foreground">{{ formatPlain(expense) }}</span>
    </component>
    <slot />
  </section>
</template>
