export type AppIconChoice = 'light' | 'dark';

const STORAGE_KEY = 'mm-app-icon';
const HREF: Record<AppIconChoice, string> = {
  light: '/icons/apple-touch-icon-180x180.png',
  dark: '/icons/apple-touch-icon-gelap-180x180.png',
};

/**
 * Ikon di layar utama iPhone/iPad. Safari menyalin `apple-touch-icon` saat
 * "Tambah ke Layar Utama" dan tidak memperbaruinya lagi, jadi pilihan ini
 * dipasang ke <link> sebelum pengguna menambahkannya. Android dan desktop
 * memakai ikon di manifest (selalu terang).
 */
export function useAppIcon() {
  const choice = useState<AppIconChoice>('theme:app-icon', () => readStored());

  function apply() {
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]')
      .forEach((link) => (link.href = HREF[choice.value]));
  }

  function setIcon(value: AppIconChoice) {
    choice.value = value;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Mode privat: pilihan hanya berlaku sampai halaman ditutup
    }
    apply();
  }

  return { choice, setIcon, apply };
}

function readStored(): AppIconChoice {
  try {
    if (localStorage.getItem(STORAGE_KEY) === 'dark') return 'dark';
  } catch {
    // abaikan
  }
  return 'light';
}

/** iPhone, atau iPad (yang mengaku sebagai Mac tetapi punya layar sentuh) */
export function isAppleTouch(): boolean {
  if (!import.meta.client) return false;
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}
