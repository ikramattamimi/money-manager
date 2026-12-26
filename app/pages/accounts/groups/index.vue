<script setup lang="ts">
import { Plus } from '@lucide/vue';
import Overlay from '@/components/base/Overlay.vue';
import SortableList from '@/components/data/SortableList.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import SettingsPage from '@/components/layout/SettingsPage.vue';
import AccountGroupForm from '@/components/money/AccountGroupForm.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import type { AccountGroup } from '@/features/accounts/api';
import { groupStyle } from '@/features/accounts/style';
import { useAccountMutations, useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { formatPlain } from '@/lib/format';

// Kelola grup akun: tambah grup sendiri, ganti nama/jenis, urutkan (seret
// pegangan), hapus yang kosong. Tiap grup diikuti akunnya. Urutan grup di sini
// dipakai di halaman Akun dan pilihan akun di form transaksi. iPad/desktop: form
// di dialog.
definePageMeta({ layout: 'app' });
useHead({ title: 'Grup akun' });

const { canEdit } = useActiveBook();
const { accounts, groups } = useAccounts();
const mutations = useAccountMutations();

const sorting = ref(false);
const list = computed(() => groups.data.value ?? []);

/** Akun aktif di tiap grup, urut seperti di halaman Akun */
const accountList = (g: AccountGroup) =>
  (accounts.data.value ?? []).filter((a) => a.group_id === g.id && !a.archived);

function subtitle(g: AccountGroup) {
  const all = (accounts.data.value ?? []).filter((a) => a.group_id === g.id);
  const active = all.filter((a) => !a.archived).length;
  const archived = all.length - active;
  const kind = groupStyle(g).label;
  if (!accounts.data.value) return kind;
  if (!all.length) return `${kind}, kosong`;
  return `${kind}, ${active} akun${archived ? `, ${archived} diarsipkan` : ''}`;
}

const formOpen = ref(false);
const editing = ref<AccountGroup | null>(null);
const session = ref(0);
const { openAsPage } = useFormPage();
function openForm(group: AccountGroup | null) {
  if (!canEdit.value) return;
  if (openAsPage(group ? `/accounts/groups/${group.id}` : '/accounts/groups/new')) return;
  editing.value = group;
  session.value++;
  formOpen.value = true;
}
</script>

<template>
  <SettingsPage title="Grup akun" back="Akun" back-to="/accounts">
    <template #right>
      <IconButton v-if="canEdit" label="Tambah grup" @click="openForm(null)">
        <Plus stroke-width="2.2" aria-hidden="true" />
      </IconButton>
    </template>

    <EmptyCard v-if="groups.isPending.value" title="Memuat grup…" />
    <EmptyCard
      v-else-if="!list.length"
      title="Belum ada grup"
      description="Buat grup dulu, mis. Bank atau E-Wallet, lalu tambahkan akun ke dalamnya."
    >
      <IosButton v-if="canEdit" @click="openForm(null)">Buat grup</IosButton>
    </EmptyCard>

    <template v-else>
      <SectionHeader label="Grup">
        <template #aside>
          <button
            v-if="canEdit && list.length > 1"
            type="button"
            class="relative after:absolute after:-inset-x-3 after:-inset-y-3 active:opacity-60"
            :aria-pressed="sorting"
            @click="sorting = !sorting"
          >
            {{ sorting ? 'Selesai' : 'Urutkan' }}
          </button>
          <span v-else>{{ list.length }}</span>
        </template>
      </SectionHeader>

      <SortableList
        v-if="sorting"
        :items="list"
        label="Urutan grup akun"
        @reorder="mutations.reorderGroups.mutate"
      >
        <template #default="{ item }">
          <GroupRow :title="item.name">
            <template #icon><ToneIcon :icon="groupStyle(item).icon" /></template>
          </GroupRow>
        </template>
      </SortableList>
      <template v-else>
        <section v-for="g in list" :key="g.id" class="border-sep pb-1.5 not-first-of-type:border-t">
          <component
            :is="GroupRow"
            :title="g.name"
            :subtitle="subtitle(g)"
            :chevron="canEdit"
            v-on="canEdit ? { click: () => openForm(g) } : {}"
          >
            <template #icon><ToneIcon :icon="groupStyle(g).icon" /></template>
          </component>
          <!-- Akun yang ada di grup ini, sejajar nama grupnya -->
          <NuxtLink
            v-for="a in accountList(g)"
            :key="a.id"
            :to="`/accounts/${a.id}`"
            class="flex min-h-11 items-center gap-3 py-1 pl-[68px] pr-[18px] active:bg-fill-press"
          >
            <span class="min-w-0 flex-1 truncate text-body font-medium">{{ a.name }}</span>
            <span class="shrink-0 text-body text-muted-foreground">{{
              formatPlain(a.balance)
            }}</span>
          </NuxtLink>
        </section>
      </template>
      <SettingsNote>
        {{
          sorting
            ? 'Seret pegangan di kanan untuk mengubah urutan.'
            : 'Grup kosong tidak tampil di halaman Akun. Grup yang masih berisi akun tidak bisa dihapus.'
        }}
      </SettingsNote>
    </template>

    <Overlay v-model:open="formOpen" labelledby="group-form-title">
      <AccountGroupForm
        :key="session"
        :group="editing"
        title-id="group-form-title"
        @close="formOpen = false"
      />
    </Overlay>
  </SettingsPage>
</template>
