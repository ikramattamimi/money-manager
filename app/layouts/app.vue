<script setup lang="ts">
import { Download, Repeat, Star } from '@lucide/vue';
import AppShell from '@/components/layout/AppShell.vue';
import MoreMenu from '@/components/layout/MoreMenu.vue';
import AccountsList from '@/components/money/AccountsList.vue';
import TransactionEditor from '@/components/money/TransactionEditor.vue';
import { useAuth } from '@/features/auth/useAuth';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useProfile } from '@/features/profile/useProfile';
import { useTxEditor } from '@/features/transactions/useTxEditor';

// Layout aplikasi: AppShell dengan data buku aktif dari Supabase. Mulai 768px
// Lainnya dan Akun tampil dua kolom (usePane): menu atau daftar akun menetap di
// kiri dan tidak dimuat ulang saat pindah halaman, halamannya di kanan. Kolom
// kiri digulir sendiri, kolom kanan digulir bersama layar. Slot selalu berada
// di elemen yang sama supaya halaman tidak dipasang ulang saat layar diputar.
const auth = useAuth();
const { book, role, canEdit } = useActiveBook();
const editor = useTxEditor();

const { currentRoute } = useRouter();
const path = computed(() => currentRoute.value.path);
const { pane } = usePane();

const ROLE_LABEL = { owner: 'Pemilik', editor: 'Editor', viewer: 'Hanya lihat' } as const;
const { displayName: userName, avatarUrl: userAvatar } = useProfile();

const extras = [
  { label: 'Bookmark', icon: Star, to: '/settings/templates' },
  { label: 'Berulang', icon: Repeat, to: '/settings/recurring' },
  { label: 'Impor', icon: Download, to: '/settings/import' },
];

async function logout() {
  await auth.signOut();
  await navigateTo('/login', { replace: true });
}
</script>

<template>
  <AppShell
    base=""
    :book-name="book?.name ?? '…'"
    :user-name="userName"
    :user-avatar="userAvatar"
    :user-role="role ? ROLE_LABEL[role] : ''"
    :extras="extras"
    :can-add="canEdit"
    :phone-add="() => editor.create()"
    @logout="logout"
  >
    <!-- Kedua kolom setinggi layar: margin membatalkan jarak tepi <main> di
         AppShell, lalu kolom kanan memberi jarak yang sama untuk page-bleed -->
    <div
      :class="
        pane && [
          '-mx-6 -mb-[calc(env(safe-area-inset-bottom,0px)+120px)] -mt-[calc(env(safe-area-inset-top,0px)+16px)] grid grid-cols-[370px_minmax(0,1fr)] xl:-mx-7 xl:-mb-10 xl:-mt-5',
          pane === 'accounts'
            ? 'lg:grid-cols-[440px_minmax(0,1fr)]'
            : 'lg:grid-cols-[400px_minmax(0,1fr)]',
        ]
      "
    >
      <nav
        v-if="pane === 'more'"
        aria-label="Lainnya"
        class="sticky top-0 flex h-dvh flex-col pt-[calc(env(safe-area-inset-top,0px)+16px)] xl:pt-0"
      >
        <div class="flex h-14 shrink-0 items-center px-9 text-[22px] font-extrabold lg:h-16">
          Lainnya
        </div>
        <div
          class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-[calc(env(safe-area-inset-bottom,0px)+110px)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:pb-6"
        >
          <MoreMenu :path="path" />
        </div>
      </nav>
      <section
        v-else-if="pane === 'accounts'"
        aria-label="Daftar akun"
        data-pane-scroll
        class="sticky top-0 h-dvh overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <AccountsList pane />
      </section>
      <div
        :class="
          pane &&
          'min-h-dvh min-w-0 border-l border-sep px-6 pb-[calc(env(safe-area-inset-bottom,0px)+120px)] pt-[calc(env(safe-area-inset-top,0px)+16px)] xl:overflow-x-clip xl:px-7 xl:pb-10 xl:pt-5'
        "
      >
        <slot />
      </div>
    </div>
    <TransactionEditor />
  </AppShell>
</template>
