<script setup lang="ts">
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { Search, X } from '@lucide/vue';
import AmountInput from '@/components/base/AmountInput.vue';
import EmptyState from '@/components/data/EmptyState.vue';
import Skeleton from '@/components/data/Skeleton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useCategories } from '@/features/categories/useCategories';
import type { DraftLink } from '@/features/quick-add/types';
import { offsetsApi, type Transaction } from '@/features/transactions/api';
import { transactionKeys } from '@/features/transactions/keys';
import { dayParts, shortDate } from '@/features/transactions/grouping';
import { formatPlain } from '@/lib/format';
import { dayKey } from '@/lib/time';

// Kaitan reimburse/utang di form transaksi (fase 10 T6).
// Pemasukan: pilih pengeluaran yang diganti dan nominal tiap kaitan.
// Pengeluaran: lihat siapa yang sudah menggantinya, lepas kaitan, atau
// "Tandai sudah diganti" untuk mencatat pemasukan penggantinya. Transaksi yang
// terkait disambung benang merah dari atas ke bawah.
const props = defineProps<{
  kind: 'income' | 'expense';
  /** Transaksi yang diedit (null = transaksi baru) */
  transaction: Transaction | null;
  /** Nominal transaksi di form saat ini */
  amount: number;
  error?: string;
}>();
const links = defineModel<DraftLink[]>('links', { required: true });
const emit = defineEmits<{
  /** Pengeluaran: catat pemasukan pengganti untuk sisa ini */
  reimburse: [remaining: number];
  /** Pemasukan baru tanpa nominal: isi dengan total kaitan */
  fillAmount: [total: number];
  /** Pengeluaran: satu kaitan sebesar ini dilepas */
  unlinked: [amount: number];
}>();

const { bookId, canEdit } = useActiveBook();
const client = useQueryClient();
const toast = useToast();
const categories = useCategories();
const accounts = useAccounts();

/** "Sab 14 Nov, BCA"; tahun ditulis kalau bukan tahun ini */
function when(iso: string, accountId?: string) {
  const key = dayKey(iso);
  const year = key.slice(0, 4) === dayKey(new Date()).slice(0, 4) ? '' : ` ${key.slice(0, 4)}`;
  const account = accounts.name(accountId);
  return `${dayParts(key).weekday} ${shortDate(key)}${year}${account ? `, ${account}` : ''}`;
}

// ---------- benang ----------
/** Jarak antar baris dan tinggi titik di dalam baris */
const STEP = 72;
const DOT = 28;
const dotX = (i: number) => (i % 2 ? 18 : 14);
const dotY = (i: number) => DOT + i * STEP;
/** Benang melengkung bergantian kiri-kanan dari baris 0 sampai baris ke-`n` */
function thread(n: number) {
  let d = `M${dotX(0)} ${dotY(0)}`;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 22 : -22;
    d += `C${dotX(i) + side} ${dotY(i) + 34} ${dotX(i + 1) - side} ${dotY(i) + 44} ${dotX(i + 1)} ${dotY(i + 1)}`;
  }
  return d;
}
const threadRows = computed(() =>
  props.kind === 'income' ? links.value.length : reimbursedBy.value.length,
);

// ---------- pemasukan ----------
const linkedTotal = computed(() => links.value.reduce((s, l) => s + l.amount, 0));
const over = computed(() => props.amount > 0 && linkedTotal.value > props.amount);

const pickerOpen = ref(false);
const query = ref('');
// Ketikan pencarian ditunda 250 ms supaya tidak memanggil RPC tiap huruf
const debounced = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
watch(query, (value) => {
  clearTimeout(timer);
  timer = setTimeout(() => (debounced.value = value), 250);
});
onBeforeUnmount(() => clearTimeout(timer));
const candidates = useQuery({
  queryKey: computed(() => [
    ...transactionKeys.all,
    'offset-candidates',
    bookId.value,
    props.transaction?.id ?? null,
    debounced.value.trim(),
  ]),
  queryFn: () =>
    offsetsApi.candidates(bookId.value!, props.transaction?.id ?? null, debounced.value),
  enabled: computed(() => pickerOpen.value && !!bookId.value),
});
const available = computed(() =>
  (candidates.data.value ?? []).filter((c) => !links.value.some((l) => l.expenseId === c.id)),
);

function add(c: NonNullable<typeof candidates.data.value>[number]) {
  // Isi sebesar sisa pengeluaran, dibatasi sisa pemasukan kalau nominalnya sudah diisi
  const room = props.amount > 0 ? Math.max(props.amount - linkedTotal.value, 0) : c.remaining;
  const amount = Math.min(c.remaining, room) || c.remaining;
  links.value = [
    ...links.value,
    {
      expenseId: c.id,
      note: c.note || categories.label(c.category_id) || 'Pengeluaran',
      occurredAt: c.occurred_at,
      amount,
      max: c.remaining,
    },
  ];
  if (props.amount === 0) emit('fillAmount', linkedTotal.value);
  pickerOpen.value = false;
  query.value = '';
}

function removeLink(expenseId: string) {
  links.value = links.value.filter((l) => l.expenseId !== expenseId);
}

// ---------- pengeluaran ----------
// Salinan lokal: lepas kaitan tidak membuat ulang form (isian lain tetap)
const reimbursedBy = ref(props.kind === 'expense' ? [...(props.transaction?.linked ?? [])] : []);
const remaining = computed(() =>
  props.transaction
    ? props.transaction.amount - reimbursedBy.value.reduce((s, l) => s + l.amount, 0)
    : 0,
);

async function unlink(incomeId: string) {
  if (!props.transaction) return;
  try {
    await offsetsApi.unlink(props.transaction.id, incomeId);
    const cut = reimbursedBy.value.find((l) => l.id === incomeId)?.amount ?? 0;
    reimbursedBy.value = reimbursedBy.value.filter((l) => l.id !== incomeId);
    emit('unlinked', cut);
    toast.show('Kaitan dilepas');
    await client.invalidateQueries({ queryKey: transactionKeys.all });
  } catch (error) {
    toast.show((error as Error).message);
  }
}
</script>

<template>
  <section aria-labelledby="link-title">
    <h3 id="link-title" class="m-0 text-[19px] font-extrabold leading-tight">
      {{ kind === 'income' ? 'Mengganti pengeluaran' : 'Diganti' }}
    </h3>

    <div v-if="threadRows" class="relative mt-1.5">
      <svg
        width="40"
        :height="dotY(threadRows) + DOT"
        class="pointer-events-none absolute left-0 top-0 text-coin"
        aria-hidden="true"
      >
        <path :d="thread(threadRows)" fill="none" stroke="currentColor" stroke-width="2.6" />
        <circle
          v-for="n in threadRows + 1"
          :key="n"
          :cx="dotX(n - 1)"
          :cy="dotY(n - 1)"
          r="6"
          fill="currentColor"
        />
      </svg>
      <!-- Baris pertama = transaksi di form ini -->
      <div class="link-row">
        <span class="link-text">
          <b>{{
            kind === 'income'
              ? transaction?.note || 'Pemasukan ini'
              : transaction?.note || categories.label(transaction?.category_id) || 'Pengeluaran'
          }}</b>
          <small>{{
            transaction ? when(transaction.occurred_at, transaction.account_id) : 'Belum disimpan'
          }}</small>
        </span>
        <span :class="['link-amount', kind === 'income' && 'text-inc']"
          >{{ kind === 'income' && amount ? '+' : '' }}{{ formatPlain(amount) }}</span
        >
      </div>
      <template v-if="kind === 'income'">
        <div v-for="(l, i) in links" :key="l.expenseId" class="link-row">
          <span class="link-text">
            <b>{{ l.note }}</b>
            <small :class="l.max !== null && l.amount > l.max && 'text-bad!'"
              >{{ when(l.occurredAt)
              }}<template v-if="l.max !== null">, sisa {{ formatPlain(l.max) }}</template></small
            >
          </span>
          <label :for="`link-amount-${i}`" class="sr-only">Nominal untuk {{ l.note }}</label>
          <AmountInput
            :id="`link-amount-${i}`"
            v-model="l.amount"
            class="w-[132px] shrink-0"
            :invalid="(l.max !== null && l.amount > l.max) || l.amount <= 0"
          />
          <button
            v-if="canEdit"
            type="button"
            class="link-cut"
            :aria-label="`Lepas kaitan ${l.note}`"
            @click="removeLink(l.expenseId)"
          >
            <X class="size-[18px]" stroke-width="2.4" aria-hidden="true" />
          </button>
        </div>
      </template>
      <template v-else>
        <div v-for="l in reimbursedBy" :key="l.id" class="link-row">
          <span class="link-text">
            <b>{{ l.note || 'Pemasukan' }}</b>
            <small>{{ when(l.occurredAt, l.accountId) }}</small>
          </span>
          <span class="link-amount text-inc">+{{ formatPlain(l.amount) }}</span>
          <button
            v-if="canEdit"
            type="button"
            class="link-cut"
            :aria-label="`Lepas kaitan dengan ${l.note || 'pemasukan'}`"
            @click="unlink(l.id)"
          >
            <X class="size-[18px]" stroke-width="2.4" aria-hidden="true" />
          </button>
        </div>
      </template>
    </div>

    <!-- Pemasukan: jumlah yang dikaitkan, lalu pilih pengeluaran -->
    <template v-if="kind === 'income'">
      <p :class="['link-note', over && 'text-bad!']">
        <template v-if="!links.length">
          Untuk reimburse atau utang yang dibayar. Bagian yang dikaitkan tidak dihitung sebagai
          pemasukan, dan pengeluarannya ikut berkurang.
        </template>
        <template v-else>
          Dikaitkan {{ formatPlain(linkedTotal)
          }}<template v-if="amount > 0"
            >,
            {{
              over
                ? 'melebihi pemasukan'
                : amount === linkedTotal
                  ? 'seluruh pemasukan ini mengganti pengeluaran'
                  : `sisa ${formatPlain(amount - linkedTotal)} tetap pemasukan`
            }}</template
          >.
        </template>
      </p>
      <p v-if="error" class="link-note text-bad!" role="alert">{{ error }}</p>
      <button v-if="canEdit" type="button" class="link-btn" @click="pickerOpen = true">
        Pilih pengeluaran
      </button>
    </template>

    <!-- Pengeluaran: sisa yang masih dihitung, lalu catat penggantinya -->
    <template v-else>
      <p class="link-note">
        <template v-if="reimbursedBy.length">
          {{
            remaining > 0
              ? `Sisa ${formatPlain(remaining)} masih dihitung sebagai pengeluaran.`
              : 'Sudah diganti penuh, tidak dihitung sebagai pengeluaran.'
          }}
        </template>
        <template v-else>
          Kalau nanti diganti (reimburse, utang dibayar), catat penggantinya di sini supaya tidak
          dihitung dua kali.
        </template>
      </p>
      <button
        v-if="canEdit && remaining > 0"
        type="button"
        class="link-btn"
        @click="emit('reimburse', remaining)"
      >
        Tandai sudah diganti
      </button>
    </template>

    <IosSheet v-model:open="pickerOpen" title="Pengeluaran yang diganti">
      <label class="mb-1 flex h-[46px] items-center gap-2 rounded-full bg-fill px-4">
        <Search class="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="sr-only">Cari pengeluaran</span>
        <input
          v-model="query"
          type="search"
          autocomplete="off"
          class="h-full min-w-0 flex-1 bg-transparent text-row outline-none placeholder:text-ter"
          placeholder="Cari catatan, mis. berobat"
        />
      </label>
      <Skeleton v-if="candidates.isPending.value" :rows="4" />
      <EmptyState
        v-else-if="!available.length"
        :icon="Search"
        title="Tidak ada pengeluaran"
        :description="
          query ? 'Tidak ada yang cocok dengan pencarian.' : 'Semua pengeluaran sudah diganti.'
        "
      />
      <button
        v-for="(c, i) in available"
        :key="c.id"
        type="button"
        :class="[
          'flex min-h-[58px] w-full items-center gap-3 py-1.5 text-left active:opacity-60',
          i && 'border-t border-sep',
        ]"
        @click="add(c)"
      >
        <span class="link-text">
          <b>{{ c.note || categories.label(c.category_id) || 'Pengeluaran' }}</b>
          <small
            >{{ when(c.occurred_at) }},
            {{ categories.label(c.category_id) || 'tanpa kategori' }}</small
          >
        </span>
        <span class="link-text flex-none! items-end">
          <b>{{ formatPlain(c.remaining) }}</b>
          <small v-if="c.remaining < c.amount">dari {{ formatPlain(c.amount) }}</small>
        </span>
      </button>
      <template #footer>
        <IosButton block variant="gray" @click="pickerOpen = false">Batal</IosButton>
      </template>
    </IosSheet>
  </section>
</template>

<style scoped>
.link-row {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding-left: 44px;
}
.link-row + .link-row {
  margin-top: 16px;
}
.link-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.link-text b {
  overflow: hidden;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.link-text small {
  overflow: hidden;
  font-size: 14px;
  line-height: 1.3;
  color: var(--muted-foreground);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.link-amount {
  flex-shrink: 0;
  font-size: 19px;
  font-weight: 700;
}
.link-cut {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 36px;
  height: 44px;
  margin-right: -10px;
  color: var(--muted-foreground);
}
.link-cut:active {
  opacity: 0.5;
}
.link-note {
  margin: 8px 0 0;
  font-size: 15px;
  line-height: 1.4;
  color: var(--muted-foreground);
}
.link-btn {
  height: 44px;
  margin-top: 10px;
  padding: 0 20px;
  border-radius: 999px;
  background: var(--fill);
  font-size: 16px;
  font-weight: 700;
  transition: transform 140ms var(--ease-out);
}
.link-btn:active {
  transform: scale(0.97);
}
</style>
