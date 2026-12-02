# AGENTS.md

Panduan untuk agent AI (Hermes, Claude Code, Codex, dll.) yang bekerja di repo ini.
Gambaran produk, setup, env, dan deploy ada di [`README.md`](README.md); file ini
hanya berisi aturan kerja yang tidak terlihat dari kode.

## Ringkas

PWA pencatat keuangan (pengganti Realbyte Money Manager) untuk iPhone, iPad, dan
desktop. Nuxt 4 SPA (`ssr: false`) + Nitro server route di Cloudflare Workers,
data di Supabase (Postgres + RLS per buku).

## Perintah

Package manager **pnpm 10**, Node 22+. Jangan pakai npm/yarn.

| Perintah            | Kapan                                                |
| ------------------- | ---------------------------------------------------- |
| `pnpm dev`          | Jalankan app di `http://localhost:3000`              |
| `pnpm test`         | Unit test Vitest                                     |
| `pnpm typecheck`    | Cek tipe (vue-tsc)                                   |
| `pnpm lint`         | ESLint                                               |
| `pnpm format:check` | Cek Prettier (`pnpm format` untuk merapikan)         |
| `pnpm build`        | Build produksi                                       |
| `pnpm db:types`     | Regenerasi `app/lib/database.types.ts` dari Supabase |

CI (`.github/workflows/ci.yml`) menjalankan: typecheck → lint → format:check →
test → build. Sebelum bilang selesai, jalankan minimal `pnpm typecheck`,
`pnpm lint`, dan `pnpm test` untuk area yang diubah.

**Jangan** menjalankan `pnpm run deploy`, `wrangler deploy`, `wrangler secret put`,
atau `supabase db push` tanpa diminta eksplisit. Semuanya menyentuh produksi.

## Struktur dan pola

```
app/features/<fitur>/   api.ts → keys.ts → use*.ts → dipakai komponen/halaman
app/components/         base, charts, data, ios, layout, money, ui (shadcn-vue)
app/lib/                util murni (format, time, gesture, uuid) + supabase client
server/api/             Nitro route (impor bank/Realbyte/foto, email undangan)
server/utils/           parser impor (bank/, realbyte, ocr, reconcile)
shared/types/           tipe yang dipakai app dan server
supabase/migrations/    migration SQL (urut timestamp)
supabase/tests/         tes SQL, dijalankan manual di SQL Editor
.ai/                    rencana fase, spec, konvensi desain
```

- **Data fetching**: lewat TanStack Vue Query. Query key didefinisikan di
  `features/<fitur>/keys.ts` (pola factory, lihat `transactions/keys.ts`).
  Panggilan Supabase ditaruh di `api.ts`, bukan di komponen.
- **Tipe database**: pakai `Tables<'…'>` / `TablesInsert<'…'>` dari
  `@/lib/database.types`. File itu **hasil generate**; jangan edit manual,
  jalankan `pnpm db:types` setelah skema berubah.
- **Logika murni** (parser, kalkulasi, periode) dipisah ke file `.ts` sendiri
  dengan `*.test.ts` di sebelahnya. Logika baru yang bisa dites wajib ada tesnya.
- **Komponen UI**: pakai yang sudah ada di `app/components/ios/` dan `ui/` dulu
  sebelum membuat baru. Aturan visual, gerak, gestur, dan checklist review layar
  ada di [`.ai/conventions/design.md`](.ai/conventions/design.md); baca sebelum
  mengubah tampilan.
- Import alias `@/` = `app/`.

## Aturan data (jangan dilanggar)

- Semua data milik **buku** (`book`), bukan user. Akses lewat `book_members`
  (`owner`/`editor`/`viewer`). Setiap tabel baru wajib punya RLS per buku.
- Nominal = **`bigint` rupiah utuh**, tidak pernah float.
- Saldo akun **dihitung** (saldo awal + transaksi), tidak disimpan.
- Transfer = **1 baris** (`account_id` → `to_account_id`, plus `fee`).
- Setiap transaksi mencatat asal (`source`, `import_batch_id`) supaya impor bisa
  dibatalkan dan tidak dobel.
- Zona waktu **`Asia/Jakarta`**; awal bulan bisa custom per buku (`monthStartDay`).
- ID transaksi dibuat di client (`@/lib/uuid`) supaya bisa diurungkan seketika.

## Database

- Perubahan skema = migration baru di `supabase/migrations/` dengan nama
  `YYYYMMDDHHMMSS_deskripsi.sql`. Jangan mengubah migration yang sudah ada.
- Setelah migration: `pnpm db:types`, lalu tambah/ubah tes di `supabase/tests/`
  bila menyentuh RLS, RPC, atau logika ledger.

## Server dan secret

- API key (Anthropic, Resend) hanya dibaca di server route lewat runtime config
  `NUXT_*`. Jangan pernah dipakai di kode `app/`.
- Hanya `NUXT_PUBLIC_*` yang boleh sampai ke browser.
- Jangan membaca, mencetak, atau commit isi `.env`. Contoh variabel ada di
  `.env.example`.
- Model OCR default `claude-haiku-5-5` (`NUXT_OCR_MODEL`).

## Gaya

- Prettier: single quote, `printWidth` 100. Jalankan `pnpm format` sebelum commit.
- Teks UI, komentar, dan pesan commit dalam **Bahasa Indonesia**.
- Pesan commit: ringkas, menjelaskan perubahan dari sisi pengguna, mis.
  `Form transaksi: angka pertama mengganti nominal yang sudah terisi`.
  Prefix `fix(scope):` boleh untuk perbaikan bug.

## Rencana dan spec

- Rencana per fase ada di `.ai/plans/` (`mvp/`, `redesign-ios/`). Cek fase
  terkait sebelum mengerjakan fitur besar.
- Spec baru memakai format [`.ai/templates/spec.md`](.ai/templates/spec.md).
