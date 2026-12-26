<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { fitText } from '@/lib/fitText';
import { formatPlain } from '@/lib/format';

// Kepala layar Akun: "Total, per akhir Desember" (ketuk = pilih bulan), nominal
// besar yang mengecil kalau panjang, lalu Aset dan Liabilitas sebaris. `name` =
// nama total akun kalau daftar sedang disaring ke satu total.
const props = defineProps<{
  name?: string;
  /** "per akhir Desember" */
  period: string;
  /** undefined = belum termuat */
  assets?: number;
  debts?: number;
  /** Bulan yang tampil bukan bulan berjalan */
  past?: boolean;
}>();
defineEmits<{ pick: []; today: [] }>();

const root = ref<HTMLElement>();
const width = useElementWidth(root, 390);
const { md } = useBreakpoint();

const total = computed(() =>
  props.assets === undefined ? '' : formatPlain(props.assets - (props.debts ?? 0)),
);
const size = computed(() => fitText(total.value, width.value - 36, md.value ? 54 : 47, 26));
</script>

<template>
  <div ref="root" class="px-[18px] pb-3.5 pt-2 md:pt-0.5 lg:pb-2.5 lg:pt-2.5">
    <div class="flex items-baseline justify-between gap-3">
      <button
        type="button"
        aria-haspopup="dialog"
        class="relative flex min-w-0 items-center gap-1 text-left text-body text-muted-foreground after:absolute after:-inset-x-2 after:-inset-y-3 active:opacity-60 md:text-row"
        @click="$emit('pick')"
      >
        <span class="truncate">{{ name ?? 'Total' }}, {{ period }}</span>
        <ChevronDown class="size-3.5 shrink-0" stroke-width="2.6" aria-hidden="true" />
      </button>
      <button
        v-if="past"
        type="button"
        class="relative shrink-0 text-label font-semibold underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 active:opacity-60"
        @click="$emit('today')"
      >
        Bulan ini
      </button>
    </div>
    <p
      class="m-0 -ml-0.5 whitespace-nowrap font-extrabold leading-[1.12] tracking-[-0.03em]"
      :style="{ fontSize: `${size}px` }"
      aria-live="polite"
    >
      {{ total || '\u00A0' }}
    </p>
    <dl
      class="m-0 flex flex-wrap gap-x-[22px] pt-[5px] text-row text-muted-foreground [&_dd]:m-0 [&_dd]:font-bold [&_dd]:text-foreground [&>div]:flex [&>div]:gap-[5px]"
    >
      <div>
        <dt>Aset</dt>
        <dd>{{ formatPlain(assets ?? 0) }}</dd>
      </div>
      <div>
        <dt>Liabilitas</dt>
        <dd>{{ formatPlain(debts ?? 0) }}</dd>
      </div>
    </dl>
    <slot />
  </div>
</template>
