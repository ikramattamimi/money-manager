<script setup lang="ts">
import { Download, Repeat, Star } from '@lucide/vue';
import AppShell from '@/components/layout/AppShell.vue';
import MoreMenu from '@/components/layout/MoreMenu.vue';
import TransactionEditor from '@/components/money/TransactionEditor.vue';
import { useAuth } from '@/features/auth/useAuth';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useProfile } from '@/features/profile/useProfile';
import { isPanePath } from '@/features/settings/menu';
import { useTxEditor } from '@/features/transactions/useTxEditor';

// Layout aplikasi: AppShell dengan data buku aktif dari Supabase. Mulai 768px
// Lainnya dan halaman pengaturan tampil dua kolom: menu menetap di kiri (tidak
// dimuat ulang saat pindah halaman), halamannya di kanan. Slot selalu berada di
// elemen yang sama supaya halaman tidak dipasang ulang saat layar diputar.
const auth = useAuth();
const { book, role, canEdit } = useActiveBook();
const editor = useTxEditor();

const { md } = useBreakpoint();
const { currentRoute } = useRouter();
const path = computed(() => currentRoute.value.path);
// Hasil baca struk dan mutasi memakai lebar penuh selama dikerjakan
const focus = useState('ui:fokus', () => false);
const pane = computed(() => md.value && !focus.value && isPanePath(path.value));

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
        pane &&
        '-mx-6 -mb-[calc(env(safe-area-inset-bottom,0px)+120px)] -mt-[calc(env(safe-area-inset-top,0px)+16px)] grid grid-cols-[370px_minmax(0,1fr)] lg:grid-cols-[400px_minmax(0,1fr)] xl:-mx-7 xl:-mb-10 xl:-mt-5'
      "
    >
      <nav
        v-if="pane"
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
