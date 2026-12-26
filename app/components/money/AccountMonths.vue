<script setup lang="ts">
import EmptyCard from '@/components/ios/EmptyCard.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import FlowRow from '@/components/money/FlowRow.vue';
import type { Account } from '@/features/accounts/api';
import { flowByDay } from '@/features/accounts/months';
import { useAccountPeriods } from '@/features/accounts/useAccountPeriods';
import { useActiveBook } from '@/features/books/useActiveBook';
import type { Transaction } from '@/features/transactions/api';
import { dayRange, weeksOf, type WeekRow } from '@/features/transactions/grouping';
import { formatPlain } from '@/lib/format';
import { dayKey, MONTHS_LONG, periodDays, periodRangeLabel } from '@/lib/time';

// Tab Bulanan di rincian akun, susunannya sama dengan Transaksi › Bulanan:
// bulan yang ada transaksinya, bulan terpilih terbuka per minggu, lalu jumlah
// per tahun. Bedanya untuk satu akun: masuk/keluar termasuk transfer dan
// koreksi, dan tiap baris menulis saldo akhirnya. Minggu selalu terbuka di
// bawah bulannya (tidak pindah ke kolom kanan), karena tab ini sendiri tampil
// di kolom sempit pada iPad.
const props = defineProps<{
  account: Account;
  /** Transaksi akun ini di bulan terpilih; null = masih dimuat */
  rows: readonly Transaction[] | null;
}>();
/** Minggu diketuk: hari terbarunya yang ada transaksi, atau null */
const emit = defineEmits<{ open: [day: string | null] }>();

const { monthStartDay } = useActiveBook();
const selected = useSelectedMonth('accounts');
const { year, month, current } = selected;
const { months, years, available, unknown, error, loading } = useAccountPeriods(
  toRef(props, 'account'),
  year,
);

const sums = computed(() => flowByDay(props.rows ?? [], props.account.id));
const weeks = computed(() =>
  weeksOf(periodDays(year.value, month.value, monthStartDay.value), sums.value, dayKey(new Date())),
);
function openWeek(w: WeekRow) {
  const days = Object.keys(sums.value).filter((k) => k >= w.from && k <= w.to);
  emit('open', days.sort().at(-1) ?? null);
}

/** Tahun berjalan membuka bulan ini, tahun lain Desembernya (sama dengan Transaksi) */
const pickYear = (y: number) =>
  selected.set(y, y === current.value.year ? current.value.month : 12);
</script>

<template>
  <div>
    <EmptyCard v-if="error" title="Bulanan gagal dimuat" :description="error.message" />
    <EmptyCard v-else-if="loading" title="Memuat bulan…" />
    <EmptyCard
      v-else-if="!months.length"
      :title="unknown ? 'Belum bisa dihitung' : 'Tidak ada transaksi'"
      :description="
        unknown
          ? `Riwayat yang termuat belum sampai tahun ${year}.`
          : `${account.name} tidak dipakai di tahun ${year}.`
      "
    />
    <template v-for="m in months" v-else :key="`${m.year}-${m.month}`">
      <FlowRow
        class="min-h-[66px]"
        :title="MONTHS_LONG[m.month - 1]!"
        :sub="periodRangeLabel(m.year, m.month, monthStartDay)"
        :income="m.inflow"
        :expense="m.outflow"
        :balance="m.end"
        :aria-expanded="m.year === year && m.month === month"
        @click="selected.set(m.year, m.month)"
      />
      <div v-if="m.year === year && m.month === month" class="border-b border-sep px-3 pb-3">
        <div class="overflow-hidden rounded-[18px] bg-fill py-[3px]">
          <button
            v-for="w in weeks"
            :key="w.from"
            type="button"
            class="week-row flex min-h-[42px] w-full items-center justify-between gap-3 px-3.5 py-1 text-row active:bg-fill-press"
            @click="openWeek(w)"
          >
            <span class="shrink-0 font-semibold">{{ dayRange(w.from, w.to) }}</span>
            <span v-if="rows" class="flex min-w-0 flex-wrap justify-end gap-x-3 font-bold">
              <span v-if="w.income" class="text-inc">+{{ formatPlain(w.income) }}</span>
              <span>{{ formatPlain(w.expense) }}</span>
            </span>
          </button>
        </div>
      </div>
    </template>

    <div v-if="years.length > 1" class="mt-2 border-t border-sep pb-2">
      <SectionHeader label="Per tahun" />
      <FlowRow
        v-for="y in years"
        :key="y.year"
        small
        class="min-h-[58px]"
        :title="String(y.year)"
        :income="y.inflow"
        :expense="y.outflow"
        :balance="y.end"
        :aria-current="y.year === year ? 'true' : undefined"
        @click="pickYear(y.year)"
      />
    </div>

    <p v-if="!available" class="m-0 px-[18px] py-3 text-label text-muted-foreground">
      Saldo per bulan dihitung dari riwayat akun terbaru. Bulan yang lebih lama tampil setelah
      pembaruan database.
    </p>
  </div>
</template>

<style scoped>
.week-row + .week-row {
  border-top: 1px solid var(--sep);
}
</style>
