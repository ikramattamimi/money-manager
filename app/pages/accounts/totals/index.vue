<script setup lang="ts">
import { Plus, Sigma } from '@lucide/vue';
import Overlay from '@/components/base/Overlay.vue';
import SortableList from '@/components/data/SortableList.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import SettingsPage from '@/components/layout/SettingsPage.vue';
import AccountTotalForm from '@/components/money/AccountTotalForm.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import type { AccountTotal } from '@/features/accounts/api';
import { useAccountMutations, useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { formatPlain } from '@/lib/format';

// Total akun: daftar total dengan saldo sekarang, lalu akun yang
// belum masuk total mana pun. Ketuk total = ubah (nama, tampil di Transaksi,
// centang akun). Urutkan lewat tombol di judul grup. iPad/desktop: form di dialog.
definePageMeta({ layout: 'app' });
useHead({ title: 'Total akun' });

const { canEdit } = useActiveBook();
const { accountTotals, totalViews, grouped, style, totalIdsOf } = useAccounts();
const mutations = useAccountMutations();

const sorting = ref(false);
/** Akun aktif tanpa total, urut seperti di halaman Akun */
const outside = computed(() =>
  grouped.value.flatMap((g) =>
    g.accounts.filter((a) => totalIdsOf(a.id).length === 0).map((a) => ({ ...a, group: g })),
  ),
);
const formOpen = ref(false);
const editing = ref<AccountTotal | null>(null);
const session = ref(0);
const { openAsPage } = useFormPage();
function openForm(total: AccountTotal | null) {
  if (!canEdit.value) return;
  if (openAsPage(total ? `/accounts/totals/${total.id}` : '/accounts/totals/new')) return;
  editing.value = total;
  session.value++;
  formOpen.value = true;
}
</script>

<template>
  <SettingsPage title="Total akun" back="Akun" back-to="/accounts">
    <template #right>
      <IconButton v-if="canEdit" label="Tambah total" @click="openForm(null)">
        <Plus stroke-width="2.2" aria-hidden="true" />
      </IconButton>
    </template>

    <EmptyCard v-if="accountTotals.isPending.value" title="Memuat total…" />
    <EmptyCard
      v-else-if="!totalViews.length"
      title="Belum ada total"
      description="Buat total seperti Uang bulanan atau Investasi, lalu centang akunnya."
    >
      <IosButton v-if="canEdit" @click="openForm(null)">Buat total</IosButton>
    </EmptyCard>

    <template v-else>
      <SectionHeader label="Total">
        <template #aside>
          <button
            v-if="canEdit && totalViews.length > 1"
            type="button"
            class="relative after:absolute after:-inset-x-3 after:-inset-y-3 active:opacity-60"
            :aria-pressed="sorting"
            @click="sorting = !sorting"
          >
            {{ sorting ? 'Selesai' : 'Urutkan' }}
          </button>
          <span v-else>{{ totalViews.length }}</span>
        </template>
      </SectionHeader>

      <SortableList
        v-if="sorting"
        :items="totalViews"
        label="Urutan total akun"
        @reorder="mutations.reorderTotals.mutate"
      >
        <template #default="{ item }">
          <GroupRow :title="item.name" :subtitle="`${item.accounts.length} akun`">
            <template #icon><ToneIcon :icon="Sigma" /></template>
          </GroupRow>
        </template>
      </SortableList>
      <template v-else>
        <component
          :is="GroupRow"
          v-for="t in totalViews"
          :key="t.id"
          bare
          :title="t.name"
          :subtitle="`${t.accounts.length} akun${t.on_transactions ? ', tampil di Transaksi' : ''}`"
          :value="formatPlain(t.sum)"
          strong
          :chevron="canEdit"
          v-on="canEdit ? { click: () => openForm(t) } : {}"
        >
          <template #icon><ToneIcon :icon="Sigma" /></template>
        </component>
      </template>
      <SettingsNote>
        Satu akun bisa ikut beberapa total. Satu total bisa tampil di halaman Transaksi: saldonya di
        atas dan transaksinya disaring ke akunnya.
      </SettingsNote>

      <section v-if="outside.length && !sorting" class="mt-3 border-t border-sep">
        <SectionHeader label="Belum masuk total" :aside="String(outside.length)" />
        <GroupRow
          v-for="a in outside"
          :key="a.id"
          bare
          :title="a.name"
          :subtitle="a.group.name"
          :value="formatPlain(a.balance)"
          strong
          :to="`/accounts/${a.id}`"
          chevron
        >
          <template #icon><ToneIcon :icon="style(a.id).icon" /></template>
        </GroupRow>
        <SettingsNote>
          Masukkan lewat centang di form total, atau Pilih banyak di halaman Akun.
        </SettingsNote>
      </section>
    </template>

    <Overlay v-model:open="formOpen" labelledby="total-form-title">
      <AccountTotalForm
        :key="session"
        :total="editing"
        title-id="total-form-title"
        @close="formOpen = false"
      />
    </Overlay>
  </SettingsPage>
</template>
