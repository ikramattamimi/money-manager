# Konvensi Desain

Acuan visual: arah **Topi**, diturunkan dari ikon koin bertopi (kanvas "Desain
Duitektif", https://claude.ai/artifact/2UvHFfHsMaPZWpkjRDWk3B). Semua layar
memakainya di HP, tablet, dan desktop. Navigasi, gestur, dan gerak tetap dari mockup iOS di `design/ios/`
(rencana di `.ai/plans/redesign-ios/`). Token dan komponen ada di `app/`, katalognya di
`/prototype/ui` dan `/prototype/tokens`.

## Token

Semua warna, radius, bayangan, dan kurva gerak berasal dari
`app/assets/css/tokens.css`: krem dan tinta bertukar tempat di mode gelap, kontras
teks ≥ 4,5:1 di keduanya. Jangan menulis nilai literal di komponen atau halaman.

- **Satu latar rata per layar**: halaman, kartu, dan grup sewarna. Pemisahnya
  garis `--sep` dan jarak, bukan kotak berbeda warna.
- **Merah hanya untuk** tombol utama, hari Minggu, kesalahan, dan lewat budget.
  Pilihan yang aktif memakai tinta (`bg-foreground text-background`).

| Kebutuhan | Pakai |
|---|---|
| Latar halaman / kartu / grup | `bg-background` / `bg-card` |
| Garis pemisah | `border-sep`, 1px, selebar layar |
| Isi garis dan batang yang belum terpakai | `bg-track` |
| Penanda bukti | `--marker` + `--marker-ink`; boros = `--primary` |
| Sorotan hasil cari / kertas struk / map bukti | `--highlight` / `--paper*` / `--folder*` |
| Isian chip, segmented, tombol abu / tekan baris | `bg-fill` / `bg-fill-2` / `active:bg-fill-press` |
| Teks utama / sekunder / meta | `text-foreground` / `text-muted-foreground` / `text-faint` |
| Placeholder, chevron | `text-ter`, `text-chevron` |
| Isi tombol utama | `bg-primary` + `text-primary-foreground` |
| Teks, ikon, fokus beraksen | `text-primary-accent` (lebih terang di mode gelap) |
| Latar lembut aksen | `bg-primary-soft` + `text-primary-accent` |
| Topi / koin | `bg-hat`, `bg-coin` (atau `var(--hat)`, `var(--coin)`) |
| Pilihan aktif (tab, segmented, chip) | `bg-foreground` + `text-background` |
| Nominal | Pemasukan `text-inc` dengan tanda "+", pengeluaran `text-exp` (tinta, bukan merah), transfer `text-muted-foreground`. Di layar tanpa "Rp" (`formatPlain`); toast dan dialog memakai `formatRupiah`. Angka sudah `tabular-nums` dari `body` |
| Status | `ok` / `warn` / `bad` (+ `-soft`). Kesalahan, hapus, lewat budget, Minggu = `bad`, jangan `exp` |
| Ikon akun/pengaturan | `ToneIcon`: ikon tinta di bulatan `bg-fill`, berwarna hanya untuk `ok`/`warn`/`bad`; `plain` = tanpa bulatan |
| Kategori | `CatMark` dengan isi `categories.mark(id)`: emoji di lingkaran `bg-fill`, ikon sewarna latar di koin warna kategori, atau `CatCoin` polos kalau belum dipilih (lihat Tanda kategori). Database: `r1`–`r6`, `neutral` |
| Papan angka, grid pilihan | `--kb-*` |

Font: **Gabarito** 400–900 di semua perangkat (di-host lewat `@nuxt/fonts`),
cadangan huruf sistem. Skala teks iOS: `text-meta` 13px keterangan dan
judul grup, `text-body` 15px nominal baris, `text-row` 16px judul baris grup,
`text-bar` 17px judul bar dan tombol besar, `text-sheet` 19px judul lembar,
`text-large` 34px judul besar. Tracking negatif hanya untuk 15px ke atas.

## Logo

Ikon app = "koin bertopi" (koin merah yang mengintip dari bawah topi). Nama app
di `shared/brand.ts`; sumber SVG di `design/logo/`, turunannya di `public/icons/`.

| File | Untuk |
|---|---|
| `public/icons/icon.svg`, `pwa-*.png` | Ikon app dan layar login (kotak krem membulat) |
| `public/icons/favicon.svg`, `favicon.ico` | 48px ke bawah: topi dan mata lebih besar. SVG ikut mode gelap sistem |
| `apple-touch-icon-*.png` / `maskable-icon-*.png` | iPhone / Android, latar penuh karena sistem yang memotong sudutnya |
| `apple-touch-icon-gelap-180x180.png` (sumber `design/logo/penuh-gelap.svg`) | Ikon gelap untuk iPhone/iPad |
| `design/logo/simbol.svg` / `simbol-gelap.svg` | Tanpa kotak, di latar terang / gelap |
| `components/base/AppIcon.vue` | Ikon di dalam app (sidebar, login), ikut tema |

Warna tetap: krem `#fffdf9`, tinta `#1d1c24`, merah `#d9382f` (di latar gelap
`#e8493f`). Jangan diwarnai ulang mengikuti aksen yang dipilih user.

iOS menyalin ikon PWA saat "Tambah ke Layar Utama" dan tidak punya varian gelap
untuk PWA. Karena itu user memilih Terang/Gelap di Gaya & warna (`useAppIcon`),
**di Safari sebelum memasang**. Android dan desktop memakai ikon terang dari manifest.

## Topi

- **Bagian koin yang terlihat = sisa budget.** Paling banyak setara ikon aplikasi
  (`ICON_VISIBLE` di `lib/hat.ts`, dua pertiga koin) = belum terpakai atau belum ada
  budget, koin hilang = habis. Bagian atas koin selalu tertutup topi; jangan pernah
  menggambar koin utuh. Jangan dipakai sebagai hiasan tanpa arti.
- `HatBrim` menggambar pinggiran topi, mahkota, dan koin; hitungannya di
  `lib/hat.ts` (miring maks 4°, turun maks 25px). Satu topi per layar.
- `TxHead` (layar Transaksi) = bar, `SubTabs`, sisa budget, tiga jumlah, dan topi
  kecil yang menempel saat digulir. "Hemat/boros N hari" dari
  `features/budgets/pace.ts`, hanya bulan berjalan, tampil dari 768px.
- `TxMark`: tanda kategori (`CatMark`), atau benang merah untuk transfer.
- `DayGroup` adalah container CSS; `TxRow` jadi kolom tabel mulai `@3xl` (768px)
  lebar wadahnya, bukan lebar layar. Prop `month` menulis bulan di judul hari.
- Baris kedua `TxRow` di HP: `Induk › Sub, Akun`. Tanpa catatan judulnya sudah nama
  kategori, jadi cukup `Induk, Akun`. Kalau sempit, keterangan lalu kategori yang
  terpotong dulu; nama akun tetap terbaca.
- Jangan mengulang bentuk (topi, tapak, dll.) sebagai pola: cepat ramai.

## Tanda kategori

Urutannya di `features/categories/mark.ts`: kolom `emoji`, emoji di depan nama, kolom
`icon` (selain `tag` = belum dipilih), tanda milik induk, lalu koin warna polos.

- **Nama tampil tanpa emoji di depannya** (`categories.label()` atau `displayName()`),
  karena emojinya sudah jadi tanda. Nama asli di `byId` hanya untuk mencocokkan,
  ekspor, dan cadangan.
- Sub-kategori selalu memakai warna induknya, dan tanda induknya selama belum punya sendiri.
- Daftar yang jadi legenda grafik (Statistik, rincian kategori) memakai `ring` supaya
  kategori beremoji tetap menunjukkan warnanya.
- Memilih tanda lewat `MarkPicker` di form kategori. Ikon baru: tambah di
  `CATEGORY_ICONS` beserta label dan kata kunci Indonesianya di `markChoices.ts`.

## Benda detektif

Satu benda satu arti. Jangan dipakai sebagai hiasan atau untuk arti lain.

| Benda | Arti | Komponen |
|---|---|---|
| Topi dan koin | Sisa budget | `HatBrim` |
| Penanda bukti bernomor | Tanggal yang sudah dicapai uangnya. Kuning di kiri hari ini = hemat, merah di kanan = boros | `BudgetLine` |
| Kaca pembesar | Memeriksa: donat Statistik, kolom Cari, membaca struk | `Donut`, `pages/search.vue` |
| Benang merah | Dua hal yang terhubung: transfer, transaksi bertaut, hasil impor yang mirip catatan lama | `TxMark`, `ImportMatchRow` |
| Map | Bukti struk dan mutasi | `EvidenceFolder`, `ReadingFolder` |
| Lubang kunci | Kunci PIN | `LockScreen` |

`BudgetLine` menerima `SlotTimeline` dari `features/budgets/timeline.ts`, yang juga
menyusun kalimatnya (`budgetSummary`, `reachedText`). Tabel budget di layar lebar
memakai `:tick="false"` dan menggambar satu garis hari ini untuk semua baris.

## Komponen iOS (`app/components/ios/`)

| Komponen | Mockup | Catatan |
|---|---|---|
| `NavBar` | `.nav`/`.navrow` | 46px HP, 56px tablet, 64px desktop. `back` = nama layar sebelumnya; slot `#title` (judul dengan koin), `#center` (navigasi bulan), `#tabs` (`SubTabs`, di dalam bar mulai 1024px), `#aside` (navigasi bulan halaman rincian, baris kedua di HP), `#right`, default = baris di bawah bar |
| `StepNav` | | "‹ Desember 2026 ›" untuk rincian; `MonthNav` untuk yang punya lembar pemilih |
| `IconButton` | `.ib` | 44px, `accent` untuk aksi utama bar, `label` wajib |
| `SubTabs` | `.subtabs` | Harian/Kalender/…, pil tinta, tanpa animasi |
| `SummaryStrip` | `.strip` | 3 kolom dengan nada `inc`/`exp` |
| `SectionHeader`, `GroupedList` + `GroupRow` | `.grp`/`.row`/`.sh` | Judul bagian, lalu baris ≥ 54px dengan garis selebar layar (`bare` = tanpa garis). Baris jadi tautan (`to`), tombol (`@click`), atau div. Slot `#icon`, `#value`, `#end` (saklar) |
| `FormGroup` + `FieldRow` (`data/`) | | Isian form: baris melebar ke tepi, tanpa kotak, di halaman maupun dialog. Kelas isian di `data/field.ts`, minimal 16px supaya iPhone tidak memperbesar halaman |
| `SettingsPage`, `MoreMenu` (`layout/`) | | Halaman pengaturan. Mulai 768px menu Lainnya menetap di kiri dan isi di kanan (`usePane`) |
| `SaveBar` (`data/`) | | Bilah simpan melayang untuk impor dan pilih banyak |
| `Segmented`, `Chip`, `IosButton`, `IosSwitch`, `EmptyCard` | `.seg`, `.chip`, `.btn`, `.sw`, `.empty` | Bulat penuh. `Segmented` `quiet` = pil terang untuk pilihan sampingan |
| `IosSheet` | `.sheet` | Lembar melayang, tarik turun dengan momentum |
| `Dock` | `.dock` | Panel bawah gaya keyboard untuk papan angka/grid |
| `IosAlert` + `useAlert().confirm()` | `.ialert` | Hanya untuk aksi yang tidak bisa diurungkan |
| `Toaster` + `useToast()` | `.toast` | Toast kaca gelap di atas, dengan Urungkan |

## Kaca

**Liquid Glass hanya di lapisan yang melayang**: tab bar, menu tahan tombol +,
toast, dialog peringatan, dan bar aksi bawah. Token `--glass-bar*`,
`--glass-menu*`, `--toast-bg`, `--alert-bg`. Bar navigasi, kartu, lembar, dan
form solid. `prefers-reduced-transparency` → solid. Kaca opnamix (`bg-glass*`,
`.lg`) hanya untuk halaman lama.

## Tata letak

| Ukuran | Navigasi | Catat transaksi |
|---|---|---|
| HP < 768px | `TabBar` bawah + `AddButton` di kanannya (semua tab; tahan = menu catat cepat) | Halaman `/transaction` (lihat Form) |
| iPad 768–1023px | `TabBar` bawah tengah + `AddButton` kanan bawah | `BottomSheet` `form` (640px di tengah) |
| iPad landscape 1024–1179px | `TabBar` bawah tengah + `AddButton` kanan bawah | `CenterDialog` |
| Desktop ≥ 1180px | `AppSidebar` | `CenterDialog`, dari tombol sidebar atau pintasan `N` |

- Breakpoint di `useBreakpoint()` dan Tailwind `md`/`lg`/`xl` (768/1024/1180).
- Halaman digulir oleh window. Konten maks 1120px di tengah (`AppShell`).
- Setiap halaman diawali `NavBar` di dalam pembungkus `page-bleed` (isi selebar
  layar, tanpa padding `AppShell`). Isi sejajar di 18px (HP) dan 36px (layar lebar).
- Daftar dan bagian selebar layar, dipisah garis. Sudut bulat hanya di lapisan
  melayang (lembar, dialog, dock, bilah kaca) dan isian (chip, baris terpilih).
- **Layar lebar memakai dua kolom** lewat `SplitPane`: ringkasan atau daftar di kiri,
  rincian di kanan, satu garis di antaranya. `from="lg"` kalau kolomnya baru muat di
  1024px, `full` kalau langsung di bawah bar halaman.
- **Lainnya dan Akun mulai 768px**: menu atau daftar akun menetap di kolom kiri
  (`layouts/app.vue`, `usePane`), semua yang dibuka tampil di kolom kanan. Kolom kiri
  digulir sendiri, kolom kanan digulir bersama layar. Kolom kiri mengikuti asal
  pengguna: Budget atau Total akun yang dibuka dari Lainnya tetap bersama menunya.
  Rute baru yang dibuka dari dua layar ini didaftarkan di `paneOf`
  (`features/settings/menu.ts`).
- Grup akun di daftar Akun tertutup sampai diketuk, di semua ukuran layar. Selama
  memilih banyak semuanya terbuka.
- Semua total akun ada di atas daftar Akun (`AccountTotals`), satu baris per total:
  saldo, perubahan sejak bulan pertama di grafik, dan garis kecil. Satu baris selalu
  terbuka dengan grafiknya dan menyaring grup di bawahnya. Total boleh berisi akun
  yang sama, jadi jangan dijumlah atau ditumpuk dalam satu grafik.
- Grafik yang diseret (`BalanceLine`): angka di layar ikut jari, bulannya baru
  dipasang saat jari dilepas supaya kolom lain tidak memuat data tiap bulan yang
  dilewati. Menggulir layar dari atas grafik tidak mengganti bulan.
- Nominal besar mengecil sendiri dengan `fitText` + `useElementWidth`; uji dengan
  nominal 10 angka di layar 360px.
- Target sentuh ≥ 44px di HP (tombol `size="touch"`), input 16px.

## Form

- **HP (< 768px): form selalu halaman penuh yang masuk dari bawah** (mockup
  `.form`). Bungkus dengan `FormPage` (bar atas "Batal" + judul + slot
  `#action`, `layout: false`); plugin `page-transition` menganimasikannya naik
  320ms dan turun 200ms. Form diberi prop `page` (atau `layout="page"`) supaya
  judulnya disembunyikan dan tombol aksinya menempel di bawah
  (`.form-page-actions`). Halaman `layout: false` dianggap form, kecuali
  `/invite`.
- **iPad dan desktop:** form tampil sebagai dialog (`Overlay` / `CenterDialog`).
- Pembuka form memanggil `useFormPage().openAsPage(path)`: di HP pindah ke
  halaman dan mengembalikan `true`; selain itu `false` dan pemanggil membuka
  dialog. Halaman form menutup dengan `closePage(fallback)` (kembali ke layar
  sebelumnya, atau `fallback` kalau dibuka langsung).
- Rute halaman form: `/transaction`, `/accounts/new`, `/accounts/[id]/edit`,
  `/accounts/[id]/adjust`, `/settings/categories/new?kind=`,
  `/settings/categories/[id]`. Form baru mengikuti pola yang sama.
- Pilihan kategori dan akun memakai `GridPicker` (grid 3 kolom gaya Realbyte:
  sel induk membuka anaknya di bawah barisnya). Di halaman HP grid menempel di
  bawah layar seperti keyboard; di dialog tampil di dalam form.
- Isian teks tetap 16px (iOS tidak memperbesar halaman). Kolom tanggal memakai
  `.field-input` yang sudah menangani lebar minimum bawaan iOS.

## Gerak

| Hal | Aturan |
|---|---|
| Tekan | `.press` (`scale(0.97)`, 160ms ease-out), ikon `.press-icon` / tombol bar `0.9`, tab `0.93` |
| Pindah tab | Tanpa animasi. Ketuk tab aktif = gulir ke atas |
| Masuk halaman rincian (HP) | Push: halaman baru dari kanan, lama ke −30% di bawah peredup, 350ms `--ease-drawer`. Kembali = pop (kebalikannya). Plugin `page-transition`, otomatis untuk semua rute |
| Form (HP) | Naik dari bawah 320ms, turun 200ms |
| iPad / desktop | Pindah halaman tanpa animasi |
| Aksi keyboard (`N`, `Esc`, Enter) | Tanpa animasi |
| Lembar (`IosSheet`) | Masuk 320ms, keluar 200ms (atau menyambung kecepatan jari), `--ease-drawer` |
| Panel dock | Muncul pertama 280ms; ganti isi tanpa animasi |
| Ganti bulan (`MonthSwipe`) | Ikut jari; bulan baru masuk dari ±44px 300ms |
| Menu tahan tombol + | 200ms skala 0,95 + opacity dari pojok tombol, keluar 150ms |
| Dialog peringatan | Masuk dari `scale(1.08)` + opacity 220ms |
| Toast | Turun dari atas lewat `@starting-style` 300ms, naik keluar 160ms |
| Sorotan baris baru | WAAPI `element.animate`, bukan transisi warna permanen |
| Muncul bertahap | `.stagger`, hanya saat app pertama dibuka |

- Hanya `transform` dan `opacity` yang dianimasikan, di bawah 300ms.
- Masuk/keluar pakai `ease-out` (`--ease-out`), gerak di layar pakai
  `--ease-in-out`. Jangan `ease-in`.
- Hover hanya untuk pointer presisi (varian `hover:` Tailwind 4 sudah
  dibatasi `@media (hover: hover)`).
- `prefers-reduced-motion`: sheet/dialog jadi fade, animasi keyframe mati.
  `prefers-reduced-transparency`: Liquid Glass jadi solid.

## Gestur

Pakai fungsi di `app/lib/gesture.ts` (`project`, `rubber`,
`createVelocityTracker`) dan pola mockup (apple-design):

- Arah dikunci setelah 10px; gerak di sumbu lain dilepas ke scroll.
- Konten bergerak 1:1 dengan jari; tulis `transform` langsung ke elemen,
  jangan lewat state Vue per frame.
- Keputusan lepas memakai **proyeksi momentum**: `posisi + project(v)` melewati
  porsi ukuran (lembar 35%, ganti bulan 40%, geser-kembali 50%). Jari yang
  berbalik arah saat dilepas = batal.
- Animasi lanjutan menyambung kecepatan jari (durasi dari sisa jarak ÷
  kecepatan, dibatasi), bukan durasi tetap.
- Batas memakai `rubber()`, bukan berhenti mendadak.
- **Geser horizontal di daftar = pindah bulan** (`MonthSwipe`), jadi baris
  transaksi tidak digeser-hapus di HP; hapus lewat form ubah + Urungkan.
- **Geser dari tepi kiri (24px) = kembali** di halaman rincian (bukan tab
  utama dan bukan form). Komponen lain mengabaikan pointer yang mulai di
  24px kiri.
- `useSwipe` lama tetap untuk komponen yang belum diganti (sheet lama, baris).

## Konfirmasi vs Urungkan

- Aksi yang bisa dibatalkan (hapus transaksi, hapus template): langsung jalan,
  lalu toast dengan **Urungkan** (`useToast().show(text, undo)`).
- Dialog konfirmasi hanya untuk yang tidak bisa dibatalkan: hapus akun beserta
  transaksinya, batalkan impor, hapus buku.

## Checklist review layar

- [ ] Mode terang dan gelap, tanpa warna literal
- [ ] HP, iPad portrait, iPad landscape, desktop sesuai tabel tata letak
- [ ] Form di HP berupa halaman (`FormPage`), bukan modal
- [ ] Tekan terasa (`.press`), target sentuh ≥ 44px di HP
- [ ] Tidak ada animasi saat pindah halaman atau aksi keyboard
- [ ] Reduce Motion dan Reduce Transparency diuji
- [ ] Safe area (notch, home indicator) di iPhone mode standalone
- [ ] Label bahasa Indonesia yang spesifik; nominal `tabular-nums`
- [ ] Hapus pakai Urungkan, bukan dialog
