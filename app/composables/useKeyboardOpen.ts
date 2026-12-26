/**
 * Papan ketik sistem sedang terbuka (HP). iOS tidak mengecilkan halaman saat
 * papan ketik muncul, jadi tombol yang menempel di bawah layar tertutup dan
 * perlu gantinya di atas.
 */
export function useKeyboardOpen() {
  const open = ref(false);
  /** Selisih kecil = bilah alamat browser, bukan papan ketik */
  const MIN = 120;

  function measure() {
    const view = window.visualViewport;
    open.value =
      !!view && view.scale <= 1.01 && document.documentElement.clientHeight - view.height > MIN;
  }
  onMounted(() => {
    measure();
    window.visualViewport?.addEventListener('resize', measure);
  });
  onBeforeUnmount(() => window.visualViewport?.removeEventListener('resize', measure));
  return open;
}
