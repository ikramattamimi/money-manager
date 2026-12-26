<script setup lang="ts">
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import SettingsPage from '@/components/layout/SettingsPage.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import MonthStartSheet from '@/components/money/MonthStartSheet.vue';
import { useActiveBook } from '@/features/books/useActiveBook';
import { monthStartCaption } from '@/features/books/monthStart';

// Pengaturan transaksi (mockup settings): hanya opsi yang sudah berfungsi.
// Tanggal awal bulan milik buku (sama dengan di Atur buku); carry-over budget
// diatur per budget, jadi di sini hanya penjelasan + tautan ke Atur budget.
// Opsi lain di mockup ada di Catatan fitur rencana redesign.
definePageMeta({ layout: 'app' });
useHead({ title: 'Pengaturan transaksi' });

const { book, bookId, isOwner, monthStartDay } = useActiveBook();
const sheetOpen = ref(false);
</script>

<template>
  <SettingsPage title="Pengaturan transaksi">
    <GroupedList label="Periode">
      <GroupRow
        v-if="isOwner && bookId"
        title="Tanggal awal bulan"
        :subtitle="monthStartCaption(monthStartDay)"
        :value="String(monthStartDay)"
        chevron
        @click="sheetOpen = true"
      />
      <GroupRow
        v-else
        title="Tanggal awal bulan"
        :subtitle="monthStartCaption(monthStartDay)"
        :value="String(monthStartDay)"
      />
    </GroupedList>
    <SettingsNote>
      Berlaku untuk buku {{ book?.name ?? 'ini' }} dan semua anggotanya: daftar transaksi,
      statistik, dan budget.
      <template v-if="!isOwner">Hanya pemilik buku yang bisa mengubahnya.</template>
    </SettingsNote>

    <GroupedList label="Perhitungan">
      <GroupRow
        title="Bawa sisa ke bulan berikutnya"
        subtitle="Diatur per budget di Atur budget"
        to="/stats/budget"
        chevron
      />
      <GroupRow
        title="Ulangi & cicilan"
        subtitle="Dicatat otomatis tiap pagi pukul 07.00 WIB"
        to="/settings/recurring"
        chevron
      />
    </GroupedList>
    <SettingsNote>
      Sisa budget bulan lalu ditambahkan ke batas bulan ini hanya untuk budget yang saklarnya
      dinyalakan.
    </SettingsNote>

    <MonthStartSheet
      v-if="bookId"
      v-model:open="sheetOpen"
      :book-id="bookId"
      :current="monthStartDay"
    />
  </SettingsPage>
</template>
