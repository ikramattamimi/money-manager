import { paneOf } from '@/features/settings/menu';
import { isTabRoot } from '@/lib/navigation';

// Kolom kiri mengikuti rute. Dicatat di afterEach supaya sudah benar sebelum
// halaman barunya dirender.
export default defineNuxtPlugin(() => {
  const router = useRouter();
  const { origin, entry } = usePane();
  origin.value = paneOf(router.currentRoute.value.path);
  router.afterEach((to, from, failure) => {
    if (failure) return;
    const before = origin.value;
    origin.value = paneOf(to.path, before);
    // Datang dari layar lain (mis. Selisih di Statistik ke rincian akun)
    const arrived = from.matched.length > 0 && before !== origin.value && !isTabRoot(to.path);
    entry.value = arrived ? to.path : null;
  });
});
