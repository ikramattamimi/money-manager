<script setup lang="ts">
import type { Component } from 'vue';
import {
  ChartPie,
  ChevronRight,
  CloudUpload,
  Download,
  FileClock,
  LockKeyhole,
  LogOut,
  Palette,
  Repeat,
  Settings,
  Sigma,
  Smartphone,
  Star,
  Tag,
  Upload,
  Wallet,
} from '@lucide/vue';
import Avatar from '@/components/data/Avatar.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useAuth } from '@/features/auth/useAuth';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useBookMembers } from '@/features/books/useBookAdmin';
import { useCategories } from '@/features/categories/useCategories';
import { useImportHistory } from '@/features/import/useImport';
import { useLock } from '@/features/lock/useLock';
import { useProfile } from '@/features/profile/useProfile';
import { useRecurringRules } from '@/features/recurring/useRecurring';
import { activeMenu } from '@/features/settings/menu';
import { useTemplates } from '@/features/templates/useTemplates';

// Menu Lainnya: kartu buku aktif, kelompok pengaturan, profil, keluar. Di HP
// ini isi halaman /more; mulai 768px menetap di kolom kiri dan `path` menyorot
// halaman yang terbuka di kanan. Nilai abu diambil dari data yang sudah dimuat.
const props = withDefaults(defineProps<{ path?: string }>(), { path: '' });

const auth = useAuth();
const profile = useProfile();
const { book, bookId } = useActiveBook();
const members = useBookMembers(bookId);
const lock = useLock();
const categories = useCategories();
const accounts = useAccounts();
const rules = useRecurringRules();
const templates = useTemplates();
const history = useImportHistory();
const { preference } = useTheme();

const THEME_LABEL = { light: 'Terang', dark: 'Gelap', system: 'Sistem' } as const;
const count = (n: number | undefined, unit = '') => (n ? `${n}${unit}` : '');

const bookCaption = computed(() => {
  const n = members.data.value?.length;
  return n ? `Buku aktif, ${n} anggota` : 'Buku aktif';
});

interface Row {
  icon: Component;
  label: string;
  value?: string;
  to: string;
}
const groups = computed<{ label: string; rows: Row[] }[]>(() => [
  {
    label: 'Transaksi',
    rows: [
      { icon: Settings, label: 'Pengaturan transaksi', to: '/settings/transactions' },
      {
        icon: Repeat,
        label: 'Ulangi & cicilan',
        value: count(rules.data.value?.filter((r) => r.active).length, ' aktif'),
        to: '/settings/recurring',
      },
      {
        icon: Star,
        label: 'Bookmark',
        value: count(templates.data.value?.length),
        to: '/settings/templates',
      },
    ],
  },
  {
    label: 'Data',
    rows: [
      {
        icon: Wallet,
        label: 'Akun & grup akun',
        value: count(accounts.active.value.length, ' akun'),
        to: '/accounts/groups',
      },
      {
        icon: Sigma,
        label: 'Total akun',
        value: count(accounts.totalViews.value.length, ' total'),
        to: '/accounts/totals',
      },
      {
        icon: Tag,
        label: 'Kategori',
        value: count((categories.data.value ?? []).filter((c) => !c.archived).length),
        to: '/settings/categories',
      },
      { icon: ChartPie, label: 'Budget', to: '/stats/budget' },
    ],
  },
  {
    label: 'Tampilan & keamanan',
    rows: [
      {
        icon: Palette,
        label: 'Gaya & warna',
        value: THEME_LABEL[preference.value],
        to: '/settings/appearance',
      },
      {
        icon: LockKeyhole,
        label: 'Kode sandi',
        value: lock.active.value ? 'PIN' : 'Mati',
        to: '/settings/lock',
      },
    ],
  },
  {
    label: 'Cadangan & impor',
    rows: [
      { icon: Download, label: 'Impor data', to: '/settings/import' },
      {
        icon: FileClock,
        label: 'Riwayat impor',
        value: count(history.data.value?.length, ' impor'),
        to: '/settings/import/history',
      },
      { icon: CloudUpload, label: 'Backup & pulihkan', to: '/settings/backup' },
      { icon: Upload, label: 'Ekspor Excel', to: '/settings/export' },
      { icon: Smartphone, label: 'Pintasan iOS', to: '/settings/shortcuts' },
    ],
  },
]);

const BOOKS = '/settings/books';
const PROFILE = '/settings/profile';
const current = computed(() =>
  props.path
    ? activeMenu(props.path, [
        BOOKS,
        PROFILE,
        ...groups.value.flatMap((g) => g.rows.map((r) => r.to)),
      ])
    : null,
);

async function logout() {
  await auth.signOut();
  await navigateTo('/login', { replace: true });
}

const ROW = 'min-h-[47px]! gap-3.5! py-1! pl-5!';
</script>

<template>
  <div>
    <NuxtLink
      :to="BOOKS"
      :aria-current="current === BOOKS ? 'page' : undefined"
      class="book-card mx-3.5 mb-1 mt-1.5 flex h-[76px] items-center gap-[13px] rounded-[24px] bg-fill pl-3.5 pr-3 active:opacity-70 aria-[current=page]:shadow-[inset_0_0_0_2px_var(--foreground)]"
    >
      <span
        class="grid size-12 shrink-0 place-items-center rounded-full bg-foreground text-lg font-extrabold text-background"
        aria-hidden="true"
        >{{ (book?.name ?? '?').slice(0, 2).toUpperCase() }}</span
      >
      <span class="flex min-w-0 flex-1 flex-col">
        <b class="truncate text-xl font-extrabold leading-tight">{{ book?.name ?? 'Buku' }}</b>
        <span class="truncate text-label text-muted-foreground">{{ bookCaption }}</span>
      </span>
      <ChevronRight
        class="size-[18px] shrink-0 text-muted-foreground"
        stroke-width="2.4"
        aria-hidden="true"
      />
    </NuxtLink>

    <GroupedList v-for="g in groups" :key="g.label" :label="g.label" quiet class="pb-0.5!">
      <GroupRow
        v-for="r in g.rows"
        :key="r.label"
        :to="r.to"
        :value="r.value"
        chevron
        :aria-current="current === r.to ? 'page' : undefined"
        :class="[ROW, current === r.to && 'bg-fill']"
      >
        <template #icon><ToneIcon :icon="r.icon" plain /></template>
        <b :class="['truncate text-bar', current === r.to ? 'font-extrabold' : 'font-semibold']">{{
          r.label
        }}</b>
      </GroupRow>
    </GroupedList>

    <GroupedList label="Profil" quiet>
      <GroupRow
        :to="PROFILE"
        chevron
        :aria-current="current === PROFILE ? 'page' : undefined"
        :class="['pl-3.5!', current === PROFILE && 'bg-fill']"
        :title="profile.displayName.value"
        :subtitle="auth.user.value?.email ?? undefined"
      >
        <template #icon>
          <Avatar :name="profile.displayName.value" :url="profile.avatarUrl.value" />
        </template>
      </GroupRow>
      <GroupRow :class="ROW" @click="logout">
        <template #icon><ToneIcon :icon="LogOut" plain class="text-bad" /></template>
        <b class="text-bar font-semibold text-bad">Keluar</b>
      </GroupRow>
    </GroupedList>
  </div>
</template>

<style scoped>
.book-card {
  transition: opacity 120ms ease;
}
</style>
