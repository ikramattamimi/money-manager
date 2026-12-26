import { isPaneRoot, type Pane } from '@/features/settings/menu';

/**
 * Kolom kiri yang menetap di layar lebar (menu Lainnya atau daftar akun).
 * `origin` mengikuti rute di semua ukuran (plugins/pane.client.ts) dan menentukan
 * tab yang aktif; `pane` hanya ada mulai 768px, dan hilang selama hasil baca
 * struk atau mutasi dikerjakan selebar layar.
 */
export function usePane() {
  const { md } = useBreakpoint();
  const origin = useState<Pane | null>('ui:pane', () => null);
  const focus = useState('ui:fokus', () => false);
  const { currentRoute } = useRouter();
  const pane = computed(() => (md.value && !focus.value ? origin.value : null));
  /** Halaman yang dibuka langsung dari layar di luar kolom ini: tetap perlu tombol kembali */
  const entry = useState<string | null>('ui:pane-entry', () => null);
  const isRoot = computed(
    () =>
      isPaneRoot(currentRoute.value.path, pane.value) && entry.value !== currentRoute.value.path,
  );
  return { origin, pane, entry, isRoot };
}
