<script setup lang="ts">
import { Pencil } from '@lucide/vue';
import Overlay from '@/components/base/Overlay.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import MonthNav from '@/components/ios/MonthNav.vue';
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import Segmented from '@/components/ios/Segmented.vue';
import SummaryStrip from '@/components/ios/SummaryStrip.vue';
import AccountForm from '@/components/money/AccountForm.vue';
import AccountMonths from '@/components/money/AccountMonths.vue';
import CardBill from '@/components/money/CardBill.vue';
import DayGroup from '@/components/money/DayGroup.vue';
import SelisihSheet from '@/components/money/SelisihSheet.vue';
import TxRow from '@/components/money/TxRow.vue';
import { accountBill, lastPayer } from '@/features/accounts/billing';
import {
  deltaFor,
  fromLedger,
  monthPlan,
  newestFirst,
  runningBalances,
  type MonthBalance,
} from '@/features/accounts/months';
import { accountSelisih } from '@/features/accounts/selisih';
import { TREND_MONTHS, useAccountMonths } from '@/features/accounts/useAccountMonth';
import { useAccountLedger, useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { transactionsApi, type Transaction } from '@/features/transactions/api';
import { groupByDay } from '@/features/transactions/grouping';
import { useTxDisplay } from '@/features/transactions/useTxDisplay';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { useMonthTransactions } from '@/features/transactions/useTransactions';
import { formatPlain } from '@/lib/format';
import { dayKey, jakartaParts, MONTHS_LONG } from '@/lib/time';

// Rincian satu akun: bar kembali, judul, bulan, dan pensil. Di HP satu halaman;
// mulai 768px tampil di kolom kanan, di samping daftar akun (layouts/app.vue).
// Bulan sama dengan layar Akun (useSelectedMonth('accounts')). Empat jumlah:
// Setoran / Penarikan / Selisih / Saldo (kartu kredit: Tagihan / Berjalan, yaitu
// belanja yang belum dicetak / Selisih / Saldo). Selisih = angka akun ini di Statistik, ketuk untuk rinciannya.
// Harian = transaksi bulan itu dengan saldo berjalan di bawah nominal; kepala
// tanggal = catat dengan akun ini. Bulanan = AccountMonths. Geser isi = pindah
// bulan.
const props = defineProps<{ id: string }>();

const id = toRef(props, 'id');
const { canEdit, monthStartDay } = useActiveBook();
const { accounts, byId, groupById, name: accountName } = useAccounts();
const { rowView } = useTxDisplay();
const editor = useTxEditor();

// Tombol + global (sejajar navbar/tab bar) di layar ini memilih akun ini;
// dilepas saat keluar supaya tidak terbawa ke halaman lain.
watch(id, (value) => (editor.contextAccount.value = value), { immediate: true });
onBeforeUnmount(() => (editor.contextAccount.value = null));

const account = computed(() => byId.value.get(id.value) ?? null);
const group = computed(() =>
  account.value ? groupById.value.get(account.value.group_id) : undefined,
);
const isCard = computed(() => group.value?.kind === 'card');

// ---------- bulan (bersama tab Akun) ----------
const selected = useSelectedMonth('accounts');
const { year, month } = selected;
const swipeKey = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}`);
const pickerOpen = ref(false);

const TABS = [
  { value: 'daily', label: 'Harian' },
  { value: 'monthly', label: 'Bulanan' },
] as const;
const tab = ref<(typeof TABS)[number]['value']>('daily');

// ---------- transaksi bulan ini untuk akun ini ----------
const monthTx = useMonthTransactions(year, month);
const rows = computed<Transaction[]>(() =>
  newestFirst(
    (monthTx.data.value ?? []).filter(
      (t) => t.account_id === id.value || t.to_account_id === id.value,
    ),
  ),
);

// ---------- saldo per bulan: RPC, atau riwayat akun kalau RPC belum ada ----------
const monthly = useAccountMonths(year, month);
const ledgerLimit = computed(() => (monthly.available.value ? 200 : 1000));
const ledger = useAccountLedger(
  id,
  ledgerLimit,
  computed(() => isCard.value || !monthly.available.value),
);
const months = computed<(MonthBalance | null)[]>(() => {
  const fromRpc = monthly.byAccount.value?.get(id.value);
  if (fromRpc) return fromRpc;
  const list = ledger.data.value;
  if (monthly.available.value || !list || !account.value) return [];
  const plan = monthPlan(year.value, month.value, TREND_MONTHS, monthStartDay.value);
  return fromLedger(list, account.value.opening_balance, list.length < ledgerLimit.value, plan);
});
/** Bulan terpilih (null kalau belum termuat, masih bulan lama, atau tidak diketahui) */
const current = computed(() => {
  const last = months.value.at(-1);
  return last && last.year === year.value && last.month === month.value ? last : null;
});
const endBalance = computed(() =>
  current.value
    ? current.value.end
    : selected.isCurrent.value && account.value
      ? account.value.balance
      : null,
);
const running = computed(() =>
  endBalance.value === null ? null : runningBalances(rows.value, id.value, endBalance.value),
);

// Setoran/penarikan dari daftar bulan ini (sudah termuat bersama tab Transaksi)
const flow = computed(() => {
  let inflow = 0;
  let outflow = 0;
  for (const t of rows.value) {
    const d = deltaFor(t, id.value);
    if (d > 0) inflow += d;
    else outflow -= d;
  }
  return { inflow, outflow };
});

// Angka yang sama dengan akun ini di Statistik → Selisih
const selisih = computed(() =>
  accountSelisih(rows.value, id.value, accountName, monthStartDay.value),
);

const selisihOpen = ref(false);
const toast = useToast();
/** Dari rincian Selisih: pasangan kaitan bisa di bulan lain, jadi dimuat dulu */
async function openTx(txId: string) {
  try {
    const tx = monthTx.data.value?.find((t) => t.id === txId) ?? (await transactionsApi.get(txId));
    if (!selisihOpen.value) return; // lembar ditutup selama memuat
    selisihOpen.value = false;
    editor.edit(tx);
  } catch (error) {
    toast.show((error as Error).message);
  }
}

const days = computed(() =>
  groupByDay(rows.value).map((d) => {
    let income = 0;
    let expense = 0;
    for (const t of d.items) {
      const delta = deltaFor(t, id.value);
      if (delta > 0) income += delta;
      else expense -= delta;
    }
    return { ...d, income, expense };
  }),
);

/** Isi baris dilihat dari akun ini: namanya tidak diulang, transfer ditulis "Dari BCA" / "Ke BCA" */
function rowOf(t: Transaction) {
  const view = rowView(t, id.value);
  if (view.transfer) {
    const incoming = t.to_account_id === id.value;
    const other = accountName(incoming ? t.account_id : t.to_account_id);
    return { ...view, acct: `${incoming ? 'Dari' : 'Ke'} ${other || 'akun lain'}` };
  }
  return { ...view, acct: view.acct.slice(accountName(t.account_id).length).replace(/^ · /, '') };
}

// ---------- kartu kredit ----------
const todayKey = dayKey(new Date());
const bill = computed(() =>
  account.value && isCard.value
    ? accountBill(account.value, ledger.data.value ?? [], todayKey)
    : null,
);
const payerId = computed(() => lastPayer(ledger.data.value ?? [], id.value));

const strip = computed(() => {
  const end = endBalance.value === null ? '-' : formatPlain(endBalance.value);
  const net = { label: 'Selisih', value: formatPlain(selisih.value.net), action: true };
  if (isCard.value) {
    const b = bill.value;
    return [
      {
        label: 'Tagihan',
        value: b ? formatPlain(b.remaining) : '-',
        tone: b?.status === 'overdue' ? ('bad' as const) : undefined,
      },
      { label: 'Berjalan', value: b ? formatPlain(b.currentCharges) : '-' },
      net,
      { label: 'Saldo', value: end },
    ];
  }
  return [
    { label: 'Setoran', value: formatPlain(flow.value.inflow), tone: 'inc' as const },
    { label: 'Penarikan', value: formatPlain(flow.value.outflow) },
    net,
    { label: 'Saldo', value: end },
  ];
});

// ---------- catat di tanggal tertentu dengan akun ini ----------
function addOn(key: string) {
  if (!canEdit.value || !account.value) return;
  // Jam sekarang di tanggal itu, supaya urutan dalam hari tetap wajar
  const now = jakartaParts(new Date());
  const pad = (n: number) => String(n).padStart(2, '0');
  const occurredAt =
    key === todayKey
      ? null
      : new Date(`${key}T${pad(now.hour)}:${pad(now.minute)}:00+07:00`).toISOString();
  editor.create({
    type: 'expense',
    amount: 0,
    accountId: id.value,
    toAccountId: null,
    categoryId: null,
    note: '',
    occurredAt,
  });
}

/** Bulanan: ketuk minggu = Harian, digulir ke hari terbaru minggu itu (sama dengan Transaksi) */
function openDaily(day: string | null) {
  tab.value = 'daily';
  if (day) nextTick(() => document.getElementById(`day-${day}`)?.scrollIntoView());
}

// ---------- form ----------
// Sesuaikan saldo lewat form ubah akun (isian saldo), tidak ada baris terpisah
const formOpen = ref(false);
const session = ref(0);
const { openAsPage } = useFormPage();
function openForm() {
  if (openAsPage(`/accounts/${id.value}/edit`)) return;
  session.value++;
  formOpen.value = true;
}

const NOTE = 'm-0 px-[18px] pb-3 text-label text-muted-foreground';
</script>

<template>
  <div class="page-bleed">
    <NavBar :title="account?.name ?? 'Akun'" back="Akun" back-to="/accounts">
      <template #aside>
        <MonthNav
          :label="selected.label.value"
          :long-label="selected.longLabel.value"
          :hint="selected.rangeHint.value"
          :can-next="selected.canNext.value"
          @prev="selected.shift(-1)"
          @next="selected.shift(1)"
          @pick="pickerOpen = true"
        />
      </template>
      <template #right>
        <IconButton v-if="canEdit && account" label="Ubah akun" @click="openForm()">
          <Pencil aria-hidden="true" />
        </IconButton>
      </template>
      <!-- Tab dan nominal ikut menempel bersama header -->
      <div v-if="account" class="md:px-[18px]">
        <Segmented
          v-model="tab"
          :options="TABS"
          label="Tampilan rincian akun"
          class="mx-[18px] mt-1 md:max-w-[320px]"
        />
        <SummaryStrip :items="strip" class="pt-3!" @select="selisihOpen = true" />
      </div>
    </NavBar>
    <EmptyCard v-if="accounts.isPending.value" title="Memuat akun…" />
    <EmptyCard
      v-else-if="!account"
      title="Akun tidak ditemukan"
      description="Mungkin sudah dihapus atau ada di buku lain."
    >
      <IosButton variant="soft" to="/accounts">Ke daftar akun</IosButton>
    </EmptyCard>

    <!-- Mulai iPad isinya sejajar judul bar (36px) -->
    <MonthSwipe
      v-else
      :month-key="swipeKey"
      :prev-label="selected.neighborLabel(-1)"
      :next-label="selected.neighborLabel(1)"
      :can-next="selected.canNext.value"
      class="min-h-[50dvh] pb-6 md:px-[18px]"
      @shift="selected.shift"
    >
      <p v-if="account.archived" :class="NOTE">
        Akun ini diarsipkan. Transaksinya tetap tersimpan; pulihkan lewat Ubah akun.
      </p>

      <CardBill
        v-if="isCard && !ledger.isPending.value"
        :account="account"
        :bill="bill"
        :payer-id="payerId"
        @settings="openForm()"
      />

      <!-- Harian -->
      <template v-if="tab === 'daily'">
        <EmptyCard
          v-if="monthTx.isPending.value && !monthTx.data.value"
          class="border-t border-sep"
          title="Memuat transaksi…"
        />
        <EmptyCard
          v-else-if="!rows.length"
          class="border-t border-sep"
          title="Tidak ada transaksi"
          :description="`${account.name} tidak dipakai di ${MONTHS_LONG[month - 1]} ${year}. Geser untuk bulan lain.`"
        />
        <DayGroup
          v-for="d in days"
          :key="d.key"
          :day-key="d.key"
          :income="d.income"
          :expense="d.expense"
          :month="monthStartDay > 1"
          :addable="canEdit"
          @add="addOn(d.key)"
        >
          <TxRow
            v-for="t in d.items"
            :id="t.id"
            :key="t.id"
            v-bind="rowOf(t)"
            :balance="running?.has(t.id) ? `saldo ${formatPlain(running.get(t.id)!)}` : undefined"
            :selectable="false"
            @open="editor.edit(t)"
          />
        </DayGroup>
      </template>

      <!-- Bulanan: bulan terpilih terbuka per minggu, lalu jumlah per tahun -->
      <AccountMonths
        v-else
        :account="account"
        :rows="monthTx.data.value ? rows : null"
        class="border-t border-sep"
        @open="openDaily"
      />
    </MonthSwipe>

    <MonthPickerSheet
      v-model:open="pickerOpen"
      :year="year"
      :month="month"
      :current="selected.current.value"
      :max-index="selected.maxIndex.value"
      @pick="selected.set"
    />

    <SelisihSheet
      v-model:open="selisihOpen"
      :selisih="selisih"
      :period="selected.longLabel.value"
      @open="openTx"
    />

    <Overlay v-model:open="formOpen" labelledby="account-detail-form">
      <AccountForm
        v-if="account"
        :key="session"
        :account="account"
        title-id="account-detail-form"
        @close="formOpen = false"
      />
    </Overlay>
  </div>
</template>
