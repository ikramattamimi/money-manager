# Backlog

Permintaan yang belum dikerjakan. Hapus butirnya setelah selesai.

## 1. Rincian akun › Bulanan: samakan dengan Transaksi › Bulanan

Dicatat 2026-12-26.

**Sekarang:** daftar datar 6 bulan. Tiap baris berisi nama bulan, "saldo akhir",
pemasukan, dan pengeluaran. Ketuk bulan = pindah ke Harian bulan itu.

**Yang diminta:** tampilan sama seperti Transaksi › Bulanan: baris per bulan
dengan rentang tanggal dan total, bulan terpilih terbuka per minggu di kotak
abu-abu, lalu bagian "Per tahun" di bawahnya.

**File:** `app/components/money/AccountDetail.vue` (bagian Bulanan), acuan di
`app/pages/index.vue` (`view === 'monthly'`) dan `app/components/money/FlowRow.vue`.

**Catatan:** `useMonthsOverview` dan `useYearsOverview` menyaring per total akun,
bukan per satu akun, jadi angka per tahun untuk satu akun butuh sumber data baru.

**Belum diputuskan:** apakah "saldo akhir" per bulan tetap ditampilkan.

## 2. Kategori: pilihan ikon kembali, bisa dicari, atau pakai emoji

Dicatat 2026-12-26.

**Sekarang:** kategori hanya punya warna, emoji ditulis di nama. Pilihan ikon
dihapus di commit `4760e6b`.

**Yang diminta:** di form kategori, pilih ikon lewat kolom pencarian, atau pilih
emoji sebagai gantinya.

**File:** `app/components/money/CategoryForm.vue`,
`app/features/categories/icons.ts`, `app/features/categories/useCategories.ts`.
Isi commit `4760e6b` bisa jadi acuan untuk mengembalikan ikon di layar lain.

**Catatan:**

- Kolom `categories.icon` dan `categories.emoji` masih ada di database. `icon`
  berisi nama ikon lucide (bawaan `tag`), `emoji` berisi emoji hasil impor.
- Nama ikon di `CATEGORY_ICONS` berbahasa Inggris (`utensils`, `car`), jadi
  pencarian butuh kata kunci bahasa Indonesia.
- Ekspor Excel memakai `exportCategoryName`; emoji tidak boleh jadi dobel.
- Perbarui baris "Kategori" di `.ai/conventions/design.md`, yang menyebut
  kategori tidak punya ikon.

**Belum diputuskan:** nasib emoji yang sudah terlanjur ditulis di nama
(dipindah otomatis ke kolom `emoji`, atau dibiarkan).

## 3. Daftar transaksi: ikon kategori di kiri, nama kategori lengkap dengan induk

Dicatat 2026-12-26. Bagian ikon menunggu butir 2; bagian nama bisa duluan.

**Sekarang:** di kiri ada koin warna. Di HP, baris kedua hanya memuat nama
sub-kategori, misalnya "Family, BCA · DANA".

**Yang diminta:** ikon atau emoji kategori menggantikan koin warna, dan kategori
ditulis bersama induknya (`Induk › Sub`).

**File:** `app/components/money/TxRow.vue` (`place`), `TxMark.vue` di folder yang
sama, `app/features/transactions/useTxDisplay.ts` (`rowView`).

**Catatan:**

- Di layar lebar `TxRow` sudah menulis `Induk › Sub`; yang kurang tampilan HP.
- `TxRow` juga dipakai di pencarian, rincian akun, budget, dan statistik
  kategori, jadi semuanya ikut berubah.
- Tanda transfer (benang merah) tidak termasuk permintaan ini.
