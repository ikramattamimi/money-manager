// Terapkan tema dan ikon app pilihan user sebelum halaman pertama dirender,
// lalu ikuti perubahan tema sistem kalau pilihannya "Sistem".
export default defineNuxtPlugin({
  name: 'theme',
  enforce: 'pre',
  setup() {
    const { preference, apply } = useTheme();
    apply(preference.value);
    useAppIcon().apply();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (preference.value === 'system') apply('system');
    });
  },
});
