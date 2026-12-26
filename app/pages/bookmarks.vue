<script setup lang="ts">
import Toaster from '@/components/base/Toaster.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import NavBar from '@/components/ios/NavBar.vue';
import TxMark from '@/components/money/TxMark.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useCategories } from '@/features/categories/useCategories';
import type { Template } from '@/features/templates/api';
import { useTemplateMutations, useTemplates } from '@/features/templates/useTemplates';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { formatPlain } from '@/lib/format';

// Bookmark (datanya tabel templates): modal dari menu tahan
// tombol +. Ketuk = form catat terisi dengan tanggal hari ini. Kelola (ubah,
// hapus, urutkan) lewat "Ubah" yang membuka Lainnya → Bookmark.
definePageMeta({ layout: false });
useHead({ title: 'Bookmark' });
const { md } = useBreakpoint();
if (md.value) setPageLayout('app');

const { closePage } = useFormPage();
const close = () => closePage('/');
const templates = useTemplates();
const mutations = useTemplateMutations();
const accounts = useAccounts();
const categories = useCategories();
const editor = useTxEditor();

const caption = (t: Template) =>
  t.type === 'transfer'
    ? `${accounts.name(t.account_id)} → ${accounts.name(t.to_account_id)}`
    : [categories.label(t.category_id, true), accounts.name(t.account_id)]
        .filter(Boolean)
        .join(', ');

function use(t: Template) {
  mutations.bump.mutate(t.id);
  editor.create({
    type: t.type,
    amount: t.amount ?? 0,
    accountId: t.account_id,
    toAccountId: t.to_account_id,
    categoryId: t.category_id,
    note: t.note,
    occurredAt: null,
  });
}
</script>

<template>
  <div data-page-stage class="min-h-dvh bg-background md:page-bleed">
    <NavBar title="Bookmark" :back="md ? 'Transaksi' : undefined" line>
      <template #left>
        <button
          v-if="!md"
          type="button"
          class="h-11 px-3.5 text-row font-semibold active:opacity-50"
          @click="close"
        >
          Tutup
        </button>
      </template>
      <template #right>
        <NuxtLink
          to="/settings/templates"
          class="grid h-11 place-items-center px-3.5 text-row font-semibold active:opacity-50"
          >Ubah</NuxtLink
        >
      </template>
    </NavBar>

    <div class="w-full pb-10 md:max-w-[640px] md:px-[18px]">
      <SettingsNote class="pt-3!">
        Ketuk untuk mencatat dengan isian yang sama, tanggalnya jadi hari ini.
      </SettingsNote>
      <EmptyCard
        v-if="!templates.data.value?.length"
        :title="templates.isPending.value ? 'Memuat…' : 'Belum ada bookmark'"
        description="Buka transaksi yang sering dicatat, lalu ketuk Jadikan bookmark."
      />
      <template v-else>
        <GroupRow
          v-for="t in templates.data.value"
          :key="t.id"
          :title="t.note || t.name"
          :subtitle="caption(t)"
          :value="t.amount ? formatPlain(t.amount) : 'Isi nominal'"
          :strong="!!t.amount"
          :value-tone="t.amount && t.type === 'income' ? 'inc' : undefined"
          @click="use(t)"
        >
          <template #icon>
            <TxMark v-bind="categories.mark(t.category_id)" :transfer="t.type === 'transfer'" />
          </template>
        </GroupRow>
      </template>
    </div>
    <Toaster />
  </div>
</template>
