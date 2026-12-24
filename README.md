# ESPYRO Base

**Internal Engineering Hub, Knowledge Base & UAV Flight/Asset Operations PWA**  
ESPYRO — UAV Research Team, Politeknik Elektronika Negeri Surabaya (PENS)

Companion public showcase: `https://espyro.vercel.app/`

---

## Tentang Proyek

**ESPYRO Base** adalah aplikasi web internal tertutup (berbasis autentikasi & undangan) untuk menjadi *single source of truth* lintas angkatan bagi tim riset UAV ESPYRO. Aplikasi ini dirancang untuk menyelesaikan dua masalah utama tim UAV:

1. **Hilangnya pengetahuan teknis saat regenerasi tahunan** ketika anggota senior lulus.
2. **Tersebarnya catatan penerbangan dan log baterai** di banyak perangkat dan chat.

### Prinsip Desain & Teknologi Utama

- **Zero-Hardcode Modularity:** Divisi, sub-tim, tag musim, airframe, motor, propeller, pre-flight checklist, template catatan, dan referensi eksternal seluruhnya tersimpan di PostgreSQL dan dapat dikelola langsung melalui UI tanpa mengubah kode. Seed awal berisi divisi Fixed Wing dan LELA, serta sub-tim Mechanical, Electrical, Programming, dan Official.
- **Sistem Desain "ESPYRO Ground Control Workspace" (`ENERGY 2 / RHYTHM 2 / MOTION 3`):** Satu keluarga visual dengan landing page referensi `espyro-website-main` dengan fungsi *internal hub* utuh — *strictly Light Mode* pada kanvas kerja (`#f5f7fa` / `#ffffff` / `#eaf0f6`) dengan **aksen kontras Hangar (`#0a1e33`)** terukur pada panel identitas Login/Register dan ringkasan musim di Dashboard. Menggunakan **sudut tegas `3px`**, **shadow navy berlapis** (tombol, panel, kartu terangkat, overlay), **label status** pada warna pita dengan tanda berwarna per status, **latar peta kontur**, hairline `1px solid #c9d4e0`, motif bersama `AviationMotifs.tsx` (`Star`, `Feathers`, `Corners`, `Contours`, `PageHeader`), **compact sticky top navbar** (`h-14 md:h-16`, `max-w-[1280px]`, solid tanpa blur), navigasi **Smart Back + Breadcrumb** (`PageBreadcrumb`), **skeleton** berbentuk sama dengan isi halaman, gerak singkat `120ms` sampai `360ms` untuk perpindahan halaman, tab, tombol, kartu, dan dialog (menghormati `prefers-reduced-motion`), tipografi `Sora` + `Inter`, serta `IBM Plex Mono` (`tabular-nums`) untuk telemetri dan kode.
- **Penempatan Logo Presisi (Trimmed Brand Assets):** Top Navbar memakai pasangan asset hasil trim **`nav-mark.png`** + **`nav-word-navy.png`** (disinkronkan dari `espyro-website-main/public/brand/`) dengan indikator bintang `<Star/>` di bawah tautan aktif dan avatar inisial (`bg-hangar text-signal`). Panel Hangar Login & Register memakai **`nav-mark-white.png`** + **`nav-word-white.png`** (`fetchPriority="high"`) serta **`pens-compact.png`** (`57 KB` transparan). Seluruh 8 file PNG original di `apps/web/public/assets/brand/` tetap dipertahankan utuh (termasuk **`espyro-logo-full-original-black.png`** untuk stiker QR baterai).
- **Username-Based Local Auth:** Login dan pendaftaran via link undangan cukup memakai **`username` + `password`** (tanpa wajib email). Kolom `email` bersifat opsional/nullable pada database.
- **Offline-First PWA & Calm Sync UX:** Banner sinkronisasi atas (`StatusStrip`) **tersembunyi saat online & tersinkron** dan hanya muncul ketika offline, sedang sync, atau terdapat draf pending. Status `Online`/tombol sync tenang tersedia di kanan top navbar (desktop) dan menu sheet (mobile). Formulir lapangan masuk antrean outbox idempoten (`client_uuid`).
- **Mobile-First Card Reflow (`390×844`):** Seluruh tabel `Logbook` otomatis berubah menjadi daftar kartu vertikal di bawah `768px` (nol scroll horizontal), dengan semua chip & tombol satu baris (`whitespace-nowrap`), touch target minimal `44px`, dan bottom quick-nav yang menghormati safe-area.
- **Model 3 Role:**
  - **Leader** (satu orang): undangan, akun, katalog modular, handover, serta validasi dan arsip di semua divisi.
  - **Division Leader** (maksimal satu per divisi, saat ini Fixed Wing dan LELA): validasi, pulihkan, dan arsip catatan serta arsip Flight Log **di divisinya sendiri**. Akunnya dibuat atau ditunjuk Leader di halaman Crew, bukan lewat link undangan.
  - **Member**: lintas divisi, jadi tidak memilih divisi saat mendaftar. Link undangan selalu menghasilkan Member.
- **Data Anggota:** Nama, NRP, Prodi (dropdown 22 prodi PENS), dan Angkatan.
- **Skema A Siklus Baterai (Anti-Hitung Ganda):** Penyelesaian Flight Log secara atomik menambah `total_cycles += 1`, mencatat event `FLIGHT_USAGE`, dan mengubah status baterai menjadi `NEEDS_CHARGE`. Log charge/storage/IR normal menambah `0` cycle kecuali pengguna secara eksplisit mencentang **Bench Test / Manual Cycle (+1)**. Pack `CHARGED > 72 jam` otomatis diberi peringatan.
- **Chunked Upload Aman Cloudflare & `pymavlink` On-Demand:** Upload file `>20 MB` dipecah per `15 MB` agar aman di bawah batas `100 MB` Cloudflare Tunnel Free Tier. File `.bin`/`.tlog` diparsing oleh subprocess CLI Python (`services/log-parser/parse_log.py`) tanpa memakan RAM idle. Seluruh metrik hasil parsing tetap dapat diedit manual (`AUTO` / `OVERRIDE`), dan **Dropping Accuracy** (`NONE` / `TEPAT` / `MELESET`) murni manual.
- **Knowledge Base 4-Status:** Editor **BlockNote** menyimpan struktur JSON ke PostgreSQL `JSONB`, mendukung slash menu `/`, tempel gambar clipboard (`Ctrl+V`), dan lampiran file. Jika catatan `VERIFIED` diedit oleh orang yang tidak berwenang di divisinya, sistem otomatis menyalin versi lama ke `note_revisions` dan menurunkan status menjadi `NEEDS_REVIEW`. Bagian *Curated References* berfokus pada dokumentasi eksternal (ArduPilot Docs, dll.) dengan toggle personal `"Sudah Dibaca"` (tanpa kuis di MVP).
- **Isi Awal:** Seed membuat akun Leader tim, daftar divisi, sub-tim, tag, checklist, template, 2 tautan referensi resmi, dan 19 catatan KRTI 2026 (8 LELA dan 11 Fixed Wing) lengkap dengan 34 gambar dan 2 model STL dari `apps/api/seed-assets/`. Catatan dengan data yang berbeda antar dokumen berstatus `Needs Review`. Menjalankan seed ulang tidak menimpa catatan yang sudah disunting atau diarsipkan tim. Hangar, Batteries, dan Flight Logs dimulai kosong sampai tim mendaftarkan wahana dan pack yang sebenarnya. Dokumen proposal asli memuat data pribadi, jadi simpan di `docs/sumber-internal/` yang tidak masuk Git.

---

## Arsitektur & Struktur Monorepo

| Layer | Teknologi |
| :--- | :--- |
| **Monorepo** | `pnpm` Workspaces |
| **Frontend (`apps/web`)** | React 19, TypeScript 5.7+, Vite 6, Tailwind CSS v4, TanStack Query v5, Dexie.js, `vite-plugin-pwa`, React Router v7, BlockNote, `lucide-react`, `qrcode.react`, `html5-qrcode` |
| **Backend API (`apps/api`)** | Hono on **Node.js 22 LTS**, Drizzle ORM, PostgreSQL 16, Zod, `@aws-sdk/client-s3` (MinIO/R2) |
| **Shared (`packages/shared`)** | Enums, skema validasi Zod, helper tanggal Indonesia & deteksi baterai >72 jam |
| **Log Parser (`services/log-parser`)** | Python 3 + `pymavlink` CLI subprocess (`parse_log.py`) |
| **Deploy Proxy** | Docker Compose dengan **Nginx** (SPA + `/api` reverse proxy), PostgreSQL 16-alpine, MinIO, Cloudflare Tunnel (`cloudflared`), dan Tailscale untuk akses admin |

```text
ESPYRO-BASE/
├── PRD.md                    # Spesifikasi produk, skema DB & kontrak API
├── PRODUCT.md                # Product truth (impeccable schema v1)
├── DESIGN.md                 # Sistem desain "ESPYRO Ground Control Workspace"
├── AGENTS.md                 # Kontrak kerja AI coding agent (impeccable, ponytail, graphify, antislop, RTK)
├── docker-compose.yml        # Stack self-hosted (postgres, minio, api, web, cloudflared)
├── .env.example              # Template variabel lingkungan
├── packages/shared/          # Shared Zod schemas, enums & helpers
├── services/log-parser/      # Worker CLI Python pymavlink + unit tests
├── apps/api/                 # Hono REST API, Drizzle migrations, seed & PGlite tests
└── apps/web/                 # React 19 + Tailwind v4 PWA & brand assets
    └── public/assets/brand/  # 8 PNG asli + 5 aset nav/PENS ringkas dari espyro-website-main
```

---

## Tampilan Desktop (`1440×900`)

Seluruh tangkapan layar berikut diambil dari server preview lokal (`1440×900`, `fullPage: true`) pada database salinan. Akun dan wahana bernama "Uji" di gambar hanya data uji dan tidak ikut dalam seed.

### 1. Login (`/login`)
Halaman autentikasi terbingkai tajam (`max-w-[920px]`): panel kiri **Hangar `#0a1e33`** dengan `Contours`, **`nav-mark-white.png`** + **`nav-word-white.png`**, `Feathers`, dan `pens-compact.png`; panel kanan formulir Light Mode **`Username` + `Password`**.

![Halaman Login ESPYRO Base](docs/screenshots/01-login.png)

### 2. Register via Invite (`/register`)
Halaman pendaftaran anggota baru via token undangan dengan pasangan panel Hangar `#0a1e33` dan formulir Light Mode tanpa pilihan divisi, dengan Prodi berupa dropdown.

![Halaman Register ESPYRO Base](docs/screenshots/02-register.png)

### 3. Operations Home Dashboard (`/`)
Sticky top navbar (`nav-mark.png` + `nav-word-navy.png`, indikator aktif `<Star/>`, avatar inisial), **ringkasan musim Hangar** berisi empat angka, lalu `Perlu Perhatian` dan `Penerbangan Terakhir` di kiri serta `Menunggu Review` dan `Catatan Terbaru` di kanan.

![Dashboard Operations Home](docs/screenshots/03-dashboard.png)

### 4. Flight Logs (`/flights`)
Daftar log penerbangan dengan header tabel `#eaf0f6`, sorotan sesi aktif `In Flight`, filter status/divisi, snapshot komponen historis, durasi terbang (`mm:ss`), jangkauan maksimum, konsumsi `mAh`, dan label sumber data.

![Halaman Flight Logs](docs/screenshots/04-flights.png)

### 5. Pre-Flight Session (`/flights/preflight`)
Formulir tahap 1 sebelum terbang dengan `PageBreadcrumb` dan checklist sticky yang menampilkan progres. Bila belum ada airframe atau baterai, halaman ini mengarahkan Leader untuk mendaftarkannya.

![Halaman Pre-Flight Session](docs/screenshots/05-preflight.png)

### 6. Flight Detail & Post-Flight (`/flights/:id`)
`DataPlate` snapshot komponen imutabel, panel upload chunked `.bin`/`.tlog` (per 15 MB), peringatan akurasi, seluruh metrik numerik (`AUTO`/`OVERRIDE`/`MANUAL`), dan bagian **Dropping Accuracy** murni manual.

![Halaman Detail Flight Log](docs/screenshots/06-flight-detail.png)

### 7. Battery Registry (`/batteries`)
Registri pack Li-Ion & Li-Po dengan ringkasan peringatan (`Charged >72h`, `Needs Charge`, `Needs Check`), tombol **Scan QR** dan **Add Pack** (Leader), filter status, siklus Skema A, dan rata-rata IR (`mΩ`).

![Halaman Battery Registry](docs/screenshots/07-batteries.png)

### 8. Battery Detail, QR Label & Quick Log (`/batteries/:id`)
`DataPlate` spesifikasi pack, stiker QR monokrom ringkas dengan logo hitam hasil trim, form Quick Log Skema A (checkbox `Bench Test / Manual Cycle (+1)` default mati), grafik tren tegangan dan IR, serta unified timeline.

![Halaman Detail Baterai](docs/screenshots/08-battery-detail.png)

### 9. Knowledge Base (`/knowledge`)
Tab `Research Notes` / `Curated References` dengan penanda yang bergeser, pemilih 4 template catatan baru, catatan riset dalam bentuk kartu yang dikelompokkan per divisi, serta direktori referensi eksternal dengan tombol `Sudah Dibaca`.

![Halaman Knowledge Base](docs/screenshots/09-knowledge.png)

### 10. Note Editor — BlockNote (`/knowledge/notes/:id`)
Editor blok **BlockNote** bertema Light Mode dengan strip header `#eaf0f6` (`Knowledge / Research Note`), judul panjang yang membungkus, tombol `Tambah Blok` dan Save tetap di mobile, `/` slash command, `Ctrl+V` tempel gambar, modal `Panduan Menulis` (`Escape`), kontrol review dan arsip untuk Leader dan Division Leader terkait, serta riwayat revisi.

![Halaman Editor Catatan BlockNote](docs/screenshots/10-note-editor.png)

### 11. Crew & Invites (`/crew`)
Grid `CrewCard` berisi NRP, Angkatan, dan Prodi. Khusus Leader: penunjukan ketua divisi, form akun Division Leader, dan pembuat link undangan.

![Halaman Crew & Invites](docs/screenshots/11-crew.png)

### 12. Modular Settings (`/settings` — Leader Only)
Empat tab (`Taxonomy`, `Hangar & Propulsion`, `Checklists`, `Templates`) berisi formulir dan tabel master data.

![Halaman Modular Settings](docs/screenshots/12-settings.png)

### 13. Profile (`/profile`)
Kartu identitas `ESPYRO / CREW ID` dan form untuk memperbarui nama, prodi, angkatan, dan password.

![Halaman Profile](docs/screenshots/13-profile.png)

---

## Tampilan Mobile Preview (`390×844`)

Seluruh layar mobile bebas horizontal scroll (`scrollWidth = 390 <= 390`), menggunakan compact header (`56px`), laci navigasi (`<dialog>`, `Escape`), bottom quick-nav (`Home`, `Flights`, `Battery`, `Notes`), dan daftar kartu vertikal untuk menggantikan tabel desktop.

| Login | Dashboard | Flight Logs (Cards) |
| :---: | :---: | :---: |
| ![Login Mobile](docs/screenshots/m01-login.png) | ![Dashboard Mobile](docs/screenshots/m02-dashboard.png) | ![Flights Mobile](docs/screenshots/m03-flights.png) |

| Batteries (Cards) | Knowledge Base (Cards) | Crew Roster (Cards) |
| :---: | :---: | :---: |
| ![Batteries Mobile](docs/screenshots/m04-batteries.png) | ![Knowledge Mobile](docs/screenshots/m05-knowledge.png) | ![Crew Mobile](docs/screenshots/m06-crew.png) |

---

## Tutorial Menjalankan Website dari Awal

### Prasyarat Umum

- **Git**
- **Untuk Mode Docker (Production / Lab PC):** Docker Engine + Docker Compose v2
- **Untuk Mode Development Lokal:** **Node.js 22 LTS** (atau lebih baru), **pnpm 10+**, **Python 3.10+** (opsional untuk worker `pymavlink`), serta PostgreSQL 16 & MinIO (atau Docker untuk keduanya)

---

### Metode A: Menjalankan dengan Docker Compose (Direkomendasikan untuk Lab PC / Server)

1. **Salin file environment:**
   - **Windows PowerShell:**
     ```powershell
     Copy-Item .env.example .env
     ```
   - **Linux / macOS:**
     ```bash
     cp .env.example .env
     ```

2. **Edit `.env`** dan ganti seluruh nilai rahasia sebelum dipakai bersama tim:
   - `POSTGRES_PASSWORD`
   - `JWT_ACCESS_SECRET` dan `JWT_REFRESH_SECRET` (string acak minimal 32 karakter)
   - `S3_ACCESS_KEY` dan `S3_SECRET_KEY` (kredensial MinIO)
   - `SEED_LEADER_USERNAME` dan `SEED_LEADER_PASSWORD` (akun Leader pertama; nama, NRP, prodi, dan angkatannya ada di `apps/api/src/db/seed.ts`)
   - `CORS_ORIGIN` (contoh lokal: `http://localhost:8080`, atau domain tunnel Anda)
   - `COOKIE_SECURE` (`false` untuk HTTP lokal, `true` saat memakai HTTPS Cloudflare Tunnel)

3. **Build dan jalankan seluruh layanan (`postgres`, `minio`, `api`, `web`):**
   ```bash
   docker compose up -d --build
   ```
   Jika ingin langsung mengaktifkan Cloudflare Tunnel (`CLOUDFLARE_TUNNEL_TOKEN` sudah diisi di `.env`):
   ```bash
   docker compose --profile tunnel up -d --build
   ```

4. **Jalankan migrasi database Drizzle & seed data awal:**
   ```bash
   docker compose exec api pnpm --filter @espyro/api db:migrate
   docker compose exec api pnpm --filter @espyro/api db:seed
   ```
   Seed juga mengunggah gambar dan model catatan Knowledge ke MinIO, jadi layanan `minio` harus sudah berjalan. Saat memperbarui server lama, jalankan `db:migrate` sebelum `db:seed`.

5. **Buka aplikasi:**
   - **Web App:** `http://localhost:8080`
   - **API Health Check:** `http://localhost:8080/api/v1/health`
   - **MinIO Console (admin/Tailscale):** `http://localhost:9001`

6. **Login pertama kali:**
   - Gunakan `SEED_LEADER_USERNAME` dan `SEED_LEADER_PASSWORD` dari `.env` (nilai bawaannya ada di `.env.example`).
   - **Ganti password lewat Profile (`/profile`) sebelum Cloudflare Tunnel dibuka.** Password bawaan pendek dan tercatat di repository. Seed ulang tidak pernah mengubah password.
   - Di menu **Crew** (`/crew`), buat akun Division Leader untuk tiap divisi, lalu link undangan untuk anggota.

---

### Metode B: Menjalankan di Lingkungan Development Lokal (Node.js + pnpm)

1. **Aktifkan `pnpm` dan instal dependensi:**
   ```powershell
   npm install -g pnpm@10
   pnpm install
   ```

2. **Build package bersama (`@espyro/shared`):**
   ```powershell
   pnpm --filter @espyro/shared build
   ```

3. **Siapkan PostgreSQL 16 & MinIO:**
   - Jalankan PostgreSQL & MinIO melalui Docker (hanya databasenya):
     ```powershell
     docker compose up -d postgres minio
     ```
   - Salin `.env.example` ke `.env`, lalu sesuaikan `DATABASE_URL` dan `S3_ENDPOINT`.

4. **Jalankan migrasi database & seed:**
   ```powershell
   pnpm db:migrate
   pnpm db:seed
   ```

5. **Jalankan server API dan frontend Web (2 terminal terpisah):**
   - Terminal 1 (API di `http://localhost:3001`):
     ```powershell
     pnpm dev:api
     ```
   - Terminal 2 (Web Vite di `http://localhost:5173`, otomatis mem-proxy `/api` ke `3001`):
     ```powershell
     pnpm dev:web
     ```

6. **(Opsional) Pasang worker Python `pymavlink` lokal:**
   ```powershell
   python -m venv services/log-parser/.venv
   services/log-parser/.venv/Scripts/python.exe -m pip install -r services/log-parser/requirements.txt
   ```
   Arahkan `PYTHON_BIN` di `.env` ke path executable Python di dalam `.venv`.

---

### Metode C: Preview Lokal Cepat Tanpa Docker / PostgreSQL (`pnpm dev:api:local`)

Jika Anda hanya ingin mengevaluasi UI/UX dan seluruh alur fitur di laptop tanpa memasang Docker Desktop atau PostgreSQL terlebih dahulu, gunakan mode preview lokal berbasis **PGlite** persisten (`apps/api/tmp/pglite`, otomatis masuk `.gitignore` dan **tidak mengubah jalur produksi PostgreSQL**):

1. Instal dependensi & build package bersama (cukup sekali):
   ```powershell
   pnpm install
   pnpm --filter @espyro/shared build
   ```
2. Jalankan 2 terminal terpisah:
   - Terminal 1 (API PGlite lokal, migrasi dan seed otomatis):
     ```powershell
     pnpm dev:api:local
     ```
   - Terminal 2 (Frontend Vite di `http://localhost:5173`):
     ```powershell
     pnpm dev:web
     ```
3. Login dengan `SEED_LEADER_USERNAME` dan `SEED_LEADER_PASSWORD` dari `.env.example`.
4. Data yang Anda buat/ubah tersimpan di `apps/api/tmp/pglite` (file upload lokal di `apps/api/tmp/local-storage`). Hentikan server lalu hapus folder `apps/api/tmp/pglite` untuk kembali ke isi seed awal. Semua data lokal ikut hilang.

---

### Menjalankan Pengujian & Build Produksi

```powershell
# Typecheck seluruh workspace (packages/shared, apps/api, apps/web)
pnpm typecheck

# Jalankan seluruh automated tests (Vitest + PGlite + fake-indexeddb)
pnpm test

# Jalankan unit test Python log parser
python -m unittest discover -s services/log-parser/tests -v

# Build produksi (termasuk PWA service worker dist/sw.js & manifest.webmanifest)
pnpm build
```

---

## Hasil Verifikasi Terakhir (25 Des 2026)

- **Otomatis:** typecheck 3 package, build web beserta service worker, dan 28 tes Vitest (`api` 21, `shared` 5, `web` 2) lolos. Detektor `impeccable detect src` menemukan 0 anti-pattern.
- **Role:** diuji lewat API dan browser untuk Leader, Division Leader, dan Member, termasuk penolakan `403` di divisi lain.
- **Tampilan:** semua halaman pada lebar `1440px` dan `390px` tanpa scroll horizontal dan tanpa error console.
- **Gerak dan keyboard:** tab, bintang navbar, tombol, kartu, laci, dan modal konflik diuji, termasuk `Escape`, fokus yang kembali ke tombol asal, dan `prefers-reduced-motion`.
