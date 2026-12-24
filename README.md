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
- **Sistem Desain "ESPYRO Ground Control Workspace" (`ENERGY 2 / RHYTHM 2 / MOTION 2`):** Satu keluarga visual dengan landing page referensi `espyro-website-main` dengan fungsi *internal hub* utuh — *strictly Light Mode* pada kanvas kerja (`#f5f7fa` / `#ffffff` / `#eaf0f6`) dengan **aksen kontras Hangar (`#0a1e33`)** terukur pada panel identitas Login/Register dan Telemetry Strip 4-kanal Dashboard (`CH 01`–`CH 04`). Menggunakan **geometri aviasi tajam** (`0px` panel/kartu/tabel/`CrewCard`/`Logbook`, `3px` tombol, `2px` input/select), hairline `1px solid #c9d4e0`, motif bersama `AviationMotifs.tsx` (`Star`, `Feathers`, `Corners`, `Contours`, `PageHeader`), **compact sticky top navbar** (`h-14 md:h-16`, `max-w-[1280px]`, satu-satunya permukaan `backdrop-blur-md`), navigasi **Smart Back + Breadcrumb** (`PageBreadcrumb`), transisi operasional halus `150ms–260ms` (menghormati `prefers-reduced-motion`), tipografi `Sora` + `Inter`, serta `IBM Plex Mono` (`tabular-nums`) untuk telemetri dan kode.
- **Penempatan Logo Presisi (Trimmed Brand Assets):** Top Navbar memakai pasangan asset hasil trim **`nav-mark.png`** + **`nav-word-navy.png`** (disinkronkan dari `espyro-website-main/public/brand/`) dengan indikator bintang `<Star/>` di bawah tautan aktif dan avatar `EL` kotak tajam (`bg-hangar text-signal`). Panel Hangar Login & Register memakai **`nav-mark-white.png`** + **`nav-word-white.png`** (`fetchPriority="high"`) serta **`pens-compact.png`** (`57 KB` transparan). Seluruh 8 file PNG original di `apps/web/public/assets/brand/` tetap dipertahankan utuh (termasuk **`espyro-logo-full-original-black.png`** untuk stiker QR baterai).
- **Username-Based Local Auth:** Login dan pendaftaran via link undangan cukup memakai **`username` + `password`** (tanpa wajib email). Kolom `email` bersifat opsional/nullable pada database.
- **Offline-First PWA & Calm Sync UX:** Banner sinkronisasi atas (`StatusStrip`) **tersembunyi saat online & tersinkron** dan hanya muncul ketika offline, sedang sync, atau terdapat draf pending. Status `Online`/tombol sync tenang tersedia di kanan top navbar (desktop) dan menu sheet (mobile). Formulir lapangan masuk antrean outbox idempoten (`client_uuid`).
- **Mobile-First Card Reflow (`390×844`):** Seluruh tabel `Logbook` otomatis berubah menjadi daftar kartu vertikal di bawah `768px` (nol scroll horizontal), dengan semua chip & tombol satu baris (`whitespace-nowrap`), touch target minimal `44px`, dan bottom quick-nav yang menghormati safe-area.
- **Model 2-Role RBAC (`LEADER` & `MEMBER`):** Satu Leader aktif memegang akses manajemen undangan, katalog modular, soft-delete (`archived_at`), handover kepemimpinan, dan validasi catatan riset.
- **Skema A Siklus Baterai (Anti-Hitung Ganda):** Penyelesaian Flight Log secara atomik menambah `total_cycles += 1`, mencatat event `FLIGHT_USAGE`, dan mengubah status baterai menjadi `NEEDS_CHARGE`. Log charge/storage/IR normal menambah `0` cycle kecuali pengguna secara eksplisit mencentang **Bench Test / Manual Cycle (+1)**. Pack `CHARGED > 72 jam` otomatis diberi peringatan amber.
- **Chunked Upload Aman Cloudflare & `pymavlink` On-Demand:** Upload file `>20 MB` dipecah per `15 MB` agar aman di bawah batas `100 MB` Cloudflare Tunnel Free Tier. File `.bin`/`.tlog` diparsing oleh subprocess CLI Python (`services/log-parser/parse_log.py`) tanpa memakan RAM idle. Seluruh metrik hasil parsing tetap dapat diedit manual (`AUTO` / `OVERRIDE`), dan **Dropping Accuracy** (`NONE` / `TEPAT` / `MELESET`) murni manual.
- **Knowledge Base 4-Status:** Editor **BlockNote** menyimpan struktur JSON ke PostgreSQL `JSONB`, mendukung slash menu `/`, tempel gambar clipboard (`Ctrl+V`), dan lampiran file. Jika seorang `MEMBER` mengedit catatan berstatus `VERIFIED`, sistem otomatis menyalin versi lama ke `note_revisions` dan menurunkan status menjadi `NEEDS_REVIEW`. Bagian *Curated References* berfokus pada dokumentasi eksternal (ArduPilot Docs, dll.) dengan toggle personal `"Sudah Dibaca"` (tanpa kuis di MVP).
- **Isi Awal Knowledge:** Seed membuat 19 catatan KRTI 2026 (8 LELA dan 11 Fixed Wing) lengkap dengan 34 gambar dan 2 model STL dari `apps/api/seed-assets/`. Catatan dengan data yang berbeda antar dokumen berstatus `Needs Review`. Menjalankan seed ulang tidak menimpa catatan yang sudah disunting atau diarsipkan tim. Dokumen proposal asli memuat data pribadi, jadi simpan di `docs/sumber-internal/` yang tidak masuk Git.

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

Seluruh tangkapan layar berikut diambil dari server preview lokal (`1440×900`, `fullPage: true`) menggunakan akun Leader **`leader`** dengan data demo berlabel `(Demo)`.

### 1. Login (`/login`)
Halaman autentikasi terbingkai tajam (`0px`, `max-w-[920px]`): panel kiri **Hangar `#0a1e33`** dengan `Contours`, **`nav-mark-white.png`** + **`nav-word-white.png`**, `Feathers`, dan `pens-compact.png`; panel kanan formulir Light Mode **`Username` + `Password`**.

![Halaman Login ESPYRO Base](docs/screenshots/01-login.png)

### 2. Register via Invite (`/register`)
Halaman pendaftaran anggota baru via token undangan dengan pasangan panel Hangar `#0a1e33` dan formulir Light Mode tajam (`0px`/`2px`/`3px`).

![Halaman Register ESPYRO Base](docs/screenshots/02-register.png)

### 3. Operations Home Dashboard (`/`)
Sticky top navbar (`nav-mark.png` + `nav-word-navy.png`, indikator aktif `<Star/>`, avatar `EL` Hangar), `PageHeader` (`GCS / OPERATIONS HOME`), **Telemetry Strip Hangar 4-kanal (`CH 01`–`CH 04`)** dengan gauge 6-tick, dan grid asimetris `8/4` (`Perlu Perhatian` + `Flight Log / Recent` kiri; `Review Queue` + `Knowledge / Recent` kanan).

![Dashboard Operations Home](docs/screenshots/03-dashboard.png)

### 4. Flight Logs (`/flights`)
Daftar log penerbangan tajam `0px` dengan `PageHeader` (`04 / FLIGHT LOGS`), header tabel `#eaf0f6`, sorotan sesi aktif `In Flight`, filter status/divisi, snapshot komponen historis, durasi terbang (`mm:ss`), jangkauan maksimum, konsumsi `mAh`, dan label sumber data.

![Halaman Flight Logs](docs/screenshots/04-flights.png)

### 5. Pre-Flight Session (`/flights/preflight`)
Formulir tahap 1 sebelum terbang dengan `PageHeader` (`04 / PRE-FLIGHT`), `PageBreadcrumb` Smart Back, dan tata letak `7/5` dengan checklist sticky berkepala `#eaf0f6`.

![Halaman Pre-Flight Session](docs/screenshots/05-preflight.png)

### 6. Flight Detail & Post-Flight (`/flights/:id`)
`DataPlate` snapshot komponen imutabel, panel upload chunked `.bin`/`.tlog` (per 15 MB), peringatan akurasi, seluruh metrik numerik (`AUTO`/`OVERRIDE`/`MANUAL`), dan bagian **Dropping Accuracy** murni manual.

![Halaman Detail Flight Log](docs/screenshots/06-flight-detail.png)

### 7. Battery Registry (`/batteries`)
Registri pack Li-Ion & Li-Po dengan `PageHeader` (`05 / BATTERY REGISTRY`), ringkasan peringatan (`Charged >72h`, `Needs Charge`, `Needs Check`), tombol **Scan QR** dan **Add Pack** (Leader), filter status, siklus Skema A, dan rata-rata IR (`mΩ`).

![Halaman Battery Registry](docs/screenshots/07-batteries.png)

### 8. Battery Detail, QR Label & Quick Log (`/batteries/:id`)
`DataPlate` spesifikasi pack, stiker QR monokrom ringkas dengan logo hitam hasil trim, form Quick Log Skema A (checkbox `Bench Test / Manual Cycle (+1)` default mati), grafik tren `BatteryTrendChart` tajam `0px` dengan grid `#c9d4e0` dan header `#eaf0f6`, serta unified timeline.

![Halaman Detail Baterai](docs/screenshots/08-battery-detail.png)

### 9. Knowledge Base (`/knowledge`)
`PageHeader` (`06 / KNOWLEDGE BASE`), tab tajam `Research Notes` / `Curated References` dengan penanda `<Star/>` aktif, pemilih 4 template catatan baru, catatan riset dalam bentuk kartu yang dikelompokkan per divisi, serta direktori referensi eksternal dengan tombol `Sudah Dibaca`.

![Halaman Knowledge Base](docs/screenshots/09-knowledge.png)

### 10. Note Editor — BlockNote (`/knowledge/notes/:id`)
Editor blok **BlockNote** bertema Light Mode tajam `0px` dengan strip header `#eaf0f6` (`Knowledge / Research Note`), judul panjang yang membungkus, tombol `Tambah Blok` dan Save tetap di mobile, `/` slash command, `Ctrl+V` tempel gambar, modal `Panduan Menulis` (`Escape`), kontrol review Leader, serta riwayat revisi.

![Halaman Editor Catatan BlockNote](docs/screenshots/10-note-editor.png)

### 11. Crew & Invites (`/crew`)
`PageHeader` (`07 / CREW & INVITES`), tata letak `4/8` generator link undangan & tabel (Leader only), serta grid `CrewCard` tajam `0px` beraksen `Reticle` hover corners dan strip header `ESPYRO / CREW ID`.

![Halaman Crew & Invites](docs/screenshots/11-crew.png)

### 12. Modular Settings (`/settings` — Leader Only)
`PageHeader` (`08 / MODULAR SETTINGS`) dengan 4 tab tajam (`Taxonomy`, `Hangar & Propulsion`, `Checklists`, `Templates`), strip aktif `#eaf0f6`, dan formulir master data `0px`.

![Halaman Modular Settings](docs/screenshots/12-settings.png)

### 13. Profile (`/profile`)
`PageHeader` (`07 / CREW PROFILE`) dengan `PageBreadcrumb`, kartu identitas `ESPYRO / CREW ID` bermonogram kotak `EL` (`bg-hangar text-signal`), serta form `Account Settings` untuk memperbarui kelas, angkatan, divisi, dan password.

![Halaman Profile](docs/screenshots/13-profile.png)

---

## Tampilan Mobile Preview (`390×844`)

Seluruh layar mobile bebas horizontal scroll (`scrollWidth = 390 <= 390`), menggunakan compact header (`56px`), sheet navigasi Light Mode (`role="dialog"`, `Escape`), bottom quick-nav (`Home`, `Flights`, `Battery`, `Notes`), dan daftar kartu `Reticle` vertikal untuk menggantikan tabel desktop.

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
   - `SEED_LEADER_USERNAME` dan `SEED_LEADER_PASSWORD` (akun Leader pertama)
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
   - Gunakan `SEED_LEADER_USERNAME` dan `SEED_LEADER_PASSWORD` dari `.env` (default di `.env.example`: username **`leader`** / password **`EspyroLeader2026!`**).
   - Segera ganti password melalui menu **Profile** (`/profile`), lalu buat link undangan untuk anggota tim melalui menu **Crew** (`/crew`).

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
   - Terminal 1 (API PGlite lokal + migrasi otomatis + data demo):
     ```powershell
     pnpm dev:api:local
     ```
   - Terminal 2 (Frontend Vite di `http://localhost:5173`):
     ```powershell
     pnpm dev:web
     ```
3. Login dengan akun default:
   - **Username:** `leader`
   - **Password:** `EspyroLeader2026!`
4. Data yang Anda buat/ubah tersimpan di `apps/api/tmp/pglite` (file upload lokal di `apps/api/tmp/local-storage`). Untuk mereset ulang ke data demo awal, hentikan server lalu hapus folder `apps/api/tmp/pglite`.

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

## Ringkasan Hasil Verifikasi & Visual QA (ESPYRO Ground Control Workspace Sync)

- **Automated Verification:** `unittest` `4/4` OK · `typecheck` `3/3` OK · `Vitest` `20/20` OK (`shared` 5, `web` 2, `api` 13) · `build` + PWA (`dist/sw.js`, `manifest.webmanifest`, 161 precache entries) OK.
- **Impeccable & Antislop Static Audit:** `impeccable detect --json apps/web/src` → `[]` (**0 temuan**); **0** kelas `rounded-xl`/`2xl`/`lg`/`md`/`sm`, **0** `shadow-card`/`sm`/`md`/`lg`/`xl`/`2xl`, **0** em dash (`—`), **`1`** permukaan `backdrop-blur-md` (sticky navbar saja), `cursor: pointer` + `prefers-reduced-motion` aktif di base CSS.
- **R-35 Live Click-Through QA (Desktop `1440×900`, `1280×800`, `1024×768` & Mobile `390×844`):**
  - Top Navbar lolos pada `1024px`, `1280px`, `1440px` tanpa wrap/overlap (`nav-mark.png` + `nav-word-navy.png` + `<Star/>` aktif, avatar `EL` `0px` Hangar/Signal).
  - Panel gelap **Hangar `#0a1e33`** tampil akurat pada Login/Register (`Contours`, `nav-mark-white.png`, `nav-word-white.png`, `Feathers`, `pens-compact.png`) dan Telemetry Strip 4-kanal Dashboard (`CH 01`–`CH 04`, 6-tick gauges).
  - Smart Back & Breadcrumb (`PageBreadcrumb`) kembali tepat (`/` → `FL-2026-001` → `Kembali` → `/`; `/flights` → `Start Pre-Flight` → `Kembali` → `/flights`).
  - `NoteEditor`: `#note-title` → `.bn-block-content` offset **`0px`** sebelum dan sesudah `Enter ×3` + teks `"Baris uji baru"`; dialog `Panduan Menulis` tertutup dengan `Escape`.
  - Mobile `390×844`: `scrollWidth: 390` di semua 6 layar, kartu `Reticle` vertikal menggantikan tabel, drawer Light Mode `role="dialog"` + `Escape`, clearance bottom nav aman (`96px` vs `57px`), **0** gambar terlihat rusak, **0** backtick literal di `<main>`, **0** error console pasca-login.
