# ESPYRO Base

**Internal Engineering Hub, Knowledge Base & UAV Flight/Asset Operations PWA**  
ESPYRO — UAV Research Team, Politeknik Elektronika Negeri Surabaya (PENS)

Companion public showcase: `https://espyro.vercel.app/`

**Mau langsung menjalankan?** Lihat [tutorial dari awal dan akun bawaan](#tutorial-menjalankan-website-dari-awal).

---

## Tentang Proyek

**ESPYRO Base** adalah aplikasi web internal tertutup (berbasis autentikasi & undangan) untuk menjadi *single source of truth* lintas angkatan bagi tim riset UAV ESPYRO. Aplikasi ini dirancang untuk menyelesaikan dua masalah utama tim UAV:

1. **Hilangnya pengetahuan teknis saat regenerasi tahunan** ketika anggota senior lulus.
2. **Tersebarnya catatan penerbangan dan log baterai** di banyak perangkat dan chat.

### Prinsip Desain & Teknologi Utama

- **Zero-Hardcode Modularity:** Divisi, sub-tim, tag musim, airframe, motor, propeller, pre-flight checklist, template catatan, dan referensi eksternal seluruhnya tersimpan di PostgreSQL dan dapat dikelola langsung melalui UI tanpa mengubah kode. Seed awal berisi divisi Fixed Wing dan LELA, serta sub-tim Mechanical, Electrical, Programming, dan Official.
- **Sistem Desain "ESPYRO Ground Control Workspace" (`ENERGY 3 / RHYTHM 3 / MOTION 2`):** Tata letak **bento membulat** dengan warna ESPYRO yang sama seperti landing page: tile warna rata (`#f2c900`, `#0a1e33`, `#16497b`, `#b9cde0`), angka besar `Sora`, tombol pil, dan **sudut tercoak** berisi tombol panah bulat pada kartu yang bisa dibuka. Tabel, formulir, dan editor selalu di panel putih agar terbaca di bawah matahari. Latar polos `#f5f7fa` dengan **bintang kuning ESPYRO**; garis kontur hanya menjadi hiasan di dalam tile. Navigasi desktop berupa pil, sedangkan di HP berupa bar gelap mengambang dengan tombol `+` untuk Pre-Flight, catatan baru, dan scan baterai. Dilengkapi **Smart Back + Breadcrumb** (`PageBreadcrumb`), **skeleton** berbentuk sama dengan isi halaman, dan gerak singkat `120ms` sampai `560ms` yang menghormati `prefers-reduced-motion`. Huruf: `Sora` + `Inter`, dengan `IBM Plex Mono` hanya untuk kode. Aturan lengkap ada di `DESIGN.md`.
- **Penempatan Logo Presisi (Trimmed Brand Assets):** Top Navbar memakai pasangan asset hasil trim **`nav-mark.png`** + **`nav-word-navy.png`** (diambil dari landing page tim) dengan bintang kuning `<Star/>` pada tautan aktif dan avatar inisial (`bg-hangar text-signal`). Panel Hangar Login & Register memakai **`nav-mark-white.png`** + **`nav-word-white.png`** (`fetchPriority="high"`) serta **`pens-compact.png`** (`57 KB` transparan). Seluruh 8 file PNG original di `apps/web/public/assets/brand/` tetap dipertahankan utuh (termasuk **`espyro-logo-full-original-black.png`** untuk stiker QR baterai).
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
    └── public/assets/brand/  # 8 PNG asli + 5 aset nav/PENS ringkas dari landing page
```

---

## Tampilan Desktop (`1440×900`)

Seluruh tangkapan layar berikut diambil dari server preview lokal (`1440×900`, `fullPage: true`) pada database salinan. Akun dan wahana bernama "Uji" di gambar hanya data uji dan tidak ikut dalam seed.

### 1. Login (`/login`)
Kartu membulat dengan panel **Hangar `#0a1e33`** di kiri berisi logo putih, **bintang kuning ESPYRO** besar, dan garis kontur, serta formulir **`Username` + `Password`** di panel putih kanan.

![Halaman Login ESPYRO Base](docs/screenshots/01-login.png)

### 2. Register via Invite (`/register`)
Halaman pendaftaran anggota baru via token undangan dengan panel yang sama seperti Login dan formulir tanpa pilihan divisi, dengan Prodi berupa dropdown.

![Halaman Register ESPYRO Base](docs/screenshots/02-register.png)

### 3. Operations Home Dashboard (`/`)
Tile kuning menyapa pengguna dan merangkum apa yang perlu ditangani hari ini. Di sampingnya ada total waktu terbang dengan grafik batang penerbangan terakhir, disusul tile penerbangan selesai, jarak terjauh, dan catatan terverifikasi. Di bawahnya ada `Perlu Perhatian` dan `Penerbangan Terakhir` di kiri serta `Menunggu Review` dan `Catatan Terbaru` di kanan.

![Dashboard Operations Home](docs/screenshots/03-dashboard.png)

### 4. Flight Logs (`/flights`)
Daftar log penerbangan dengan tile navy untuk sesi yang sedang terbang, filter status/divisi, snapshot komponen historis, durasi terbang (`mm:ss`), jangkauan maksimum, konsumsi `mAh`, dan label sumber data.

![Halaman Flight Logs](docs/screenshots/04-flights.png)

### 5. Pre-Flight Session (`/flights/preflight`)
Formulir tahap 1 sebelum terbang dengan `PageBreadcrumb` dan checklist sticky dengan angka progres besar. Bila belum ada airframe atau baterai, halaman ini mengarahkan Leader untuk mendaftarkannya.

![Halaman Pre-Flight Session](docs/screenshots/05-preflight.png)

### 6. Flight Detail & Post-Flight (`/flights/:id`)
Tile waktu terbang dan tegangan, `DataPlate` snapshot komponen imutabel, panel upload chunked `.bin`/`.tlog` (per 15 MB), peringatan akurasi, seluruh metrik numerik (`AUTO`/`OVERRIDE`/`MANUAL`), dan bagian **Dropping Accuracy** murni manual.

![Halaman Detail Flight Log](docs/screenshots/06-flight-detail.png)

### 7. Battery Registry (`/batteries`)
Registri pack Li-Ion & Li-Po dalam bentuk kartu, dengan tile ringkasan pack yang perlu ditangani (`Charged >72h`, `Needs Charge`, `Needs Check`), tombol **Scan QR** dan **Add Pack** (Leader), filter status, siklus Skema A, dan rata-rata IR (`mΩ`).

![Halaman Battery Registry](docs/screenshots/07-batteries.png)

### 8. Battery Detail, QR Label & Quick Log (`/batteries/:id`)
Tile total siklus dan IR, `DataPlate` spesifikasi pack, stiker QR monokrom ringkas dengan logo hitam hasil trim, form Quick Log Skema A (checkbox `Bench Test / Manual Cycle (+1)` default mati), grafik tren tegangan dan IR, serta unified timeline.

![Halaman Detail Baterai](docs/screenshots/08-battery-detail.png)

### 9. Knowledge Base (`/knowledge`)
Tab `Research Notes` / `Curated References` dengan penanda yang bergeser, pemilih 4 template catatan baru, catatan riset dalam kartu bersudut tercoak yang dikelompokkan per divisi, serta direktori referensi eksternal dengan tombol `Sudah Dibaca`.

![Halaman Knowledge Base](docs/screenshots/09-knowledge.png)

### 10. Note Editor — BlockNote (`/knowledge/notes/:id`)
Editor blok **BlockNote** bertema Light Mode di lembar putih, dengan judul besar yang membungkus, blok properti, tombol `Tambah Blok` dan Save tetap di mobile, `/` slash command, `Ctrl+V` tempel gambar, modal `Panduan Menulis` (`Escape`), kontrol review dan arsip untuk Leader dan Division Leader terkait, serta riwayat revisi.

![Halaman Editor Catatan BlockNote](docs/screenshots/10-note-editor.png)

### 11. Crew & Invites (`/crew`)
Grid `CrewCard` berisi NRP, Angkatan, dan Prodi. Khusus Leader: penunjukan ketua divisi, form akun Division Leader, dan pembuat link undangan.

![Halaman Crew & Invites](docs/screenshots/11-crew.png)

### 12. Modular Settings (`/settings` — Leader Only)
Empat tab (`Taxonomy`, `Hangar & Propulsion`, `Checklists`, `Templates`) berisi formulir dan tabel master data.

![Halaman Modular Settings](docs/screenshots/12-settings.png)

### 13. Profile (`/profile`)
Tile identitas berwarna Hangar dan form untuk memperbarui nama, prodi, angkatan, dan password.

![Halaman Profile](docs/screenshots/13-profile.png)

---

## Tampilan Mobile Preview (`390×844`)

Seluruh layar mobile bebas horizontal scroll (`scrollWidth = 390 <= 390`), menggunakan compact header (`56px`), laci navigasi (`<dialog>`, `Escape`), bar navigasi gelap mengambang (`Home`, `Flights`, `Battery`, `Notes`) dengan tombol `+` di tengah untuk Pre-Flight, scan QR, dan catatan baru, dan daftar kartu vertikal untuk menggantikan tabel desktop.

| Login | Dashboard | Flight Logs (Cards) |
| :---: | :---: | :---: |
| ![Login Mobile](docs/screenshots/m01-login.png) | ![Dashboard Mobile](docs/screenshots/m02-dashboard.png) | ![Flights Mobile](docs/screenshots/m03-flights.png) |

| Batteries (Cards) | Knowledge Base (Cards) | Crew Roster (Cards) |
| :---: | :---: | :---: |
| ![Batteries Mobile](docs/screenshots/m04-batteries.png) | ![Knowledge Mobile](docs/screenshots/m05-knowledge.png) | ![Crew Mobile](docs/screenshots/m06-crew.png) |

---

## Tutorial Menjalankan Website dari Awal

Ada tiga cara. Untuk mencoba pertama kali, pakai **Cara 1**: tidak butuh Docker, PostgreSQL, atau file `.env`.

| Cara | Untuk apa | Yang dibutuhkan | Alamat |
| :--- | :--- | :--- | :--- |
| **1. Coba cepat** | Mencoba semua fitur di laptop | Git, Node.js, pnpm | `http://localhost:5173` |
| **2. Docker Compose** | Lab PC atau server tim | Git, Docker Engine, Docker Compose v2 | `http://localhost:8080` |
| **3. Development** | Mengembangkan dengan PostgreSQL asli | Git, Node.js, pnpm, Docker | `http://localhost:5173` |

### Akun bawaan

| Username | Password | Role |
| :--- | :--- | :--- |
| `aryanugroho` | `12345678` | Leader |

Akun ini dibuat otomatis saat database masih kosong. Untuk memakai nilai lain, ubah `SEED_LEADER_USERNAME` dan `SEED_LEADER_PASSWORD` di `.env` sebelum seed pertama. **Ganti password di halaman Profile (`/profile`) sebelum aplikasi dibuka ke internet.** Seed ulang tidak mengubah password yang sudah ada.

Akun lain dibuat dari menu **Crew** (`/crew`): Leader membuat akun Division Leader untuk tiap divisi dan link undangan untuk anggota.

### Persiapan (semua cara)

1. Pasang [Git](https://git-scm.com/downloads).
2. Untuk Cara 1 dan 3, pasang [Node.js](https://nodejs.org/) 22 LTS atau lebih baru, lalu pnpm:
   ```bash
   npm install -g pnpm@10
   ```
3. Ambil kode:
   ```bash
   git clone https://github.com/aryqnugroho/ESPYRO-Base.git
   cd ESPYRO-Base
   ```

Semua perintah di bawah dijalankan dari folder `ESPYRO-Base`.

---

### Cara 1: Coba cepat tanpa Docker

Database memakai **PGlite** yang tersimpan di `apps/api/tmp/`. Migrasi dan seed berjalan otomatis.

**Membawa data ke server.** Selama `dev:api:local` berjalan, setiap perubahan disalin ke `apps/api/seed-assets/master-data.json`: divisi, sub-tim, tag, motor, propeller, wahana, baterai, checklist, template, dan referensi. Commit file itu, lalu `db:seed` di server mengisinya kembali ke database yang masih kosong. Akun, catatan, flight log, dan lampiran tidak ikut. Jam terbang wahana dan siklus baterai ikut apa adanya, termasuk yang bertambah dari penerbangan uji.

1. Pasang dependensi dan build package bersama (cukup sekali):
   ```bash
   pnpm install
   pnpm --filter @espyro/shared build
   ```
2. Terminal 1, jalankan API (`http://localhost:3001`):
   ```bash
   pnpm dev:api:local
   ```
   Tunggu sampai muncul `LOCAL PREVIEW API (PGlite) listening`.
3. Terminal 2, jalankan web:
   ```bash
   pnpm dev:web
   ```
4. Buka `http://localhost:5173` dan masuk dengan akun bawaan.

Untuk mengulang dari awal, hentikan API lalu hapus folder `apps/api/tmp/pglite` dan `apps/api/tmp/local-storage`. Semua data lokal ikut hilang.

---

### Cara 2: Docker Compose (Lab PC atau server)

1. Salin file environment:
   - Windows PowerShell: `Copy-Item .env.example .env`
   - Linux atau macOS: `cp .env.example .env`
2. Edit `.env` dan ganti nilai rahasia sebelum dipakai bersama tim:
   - `POSTGRES_PASSWORD`
   - `JWT_ACCESS_SECRET` (string acak minimal 32 karakter)
   - `S3_ACCESS_KEY` dan `S3_SECRET_KEY` (kredensial MinIO)
   - `SEED_LEADER_PASSWORD`
   - `CORS_ORIGIN` menjadi `http://localhost:8080` atau domain tunnel Anda
   - `COOKIE_SECURE` tetap `false` untuk HTTP lokal, `true` untuk HTTPS
3. Build dan jalankan `postgres`, `minio`, `api`, dan `web`:
   ```bash
   docker compose up -d --build
   ```
   Untuk sekaligus mengaktifkan Cloudflare Tunnel (isi `CLOUDFLARE_TUNNEL_TOKEN` di `.env`):
   ```bash
   docker compose --profile tunnel up -d --build
   ```
4. Jalankan migrasi dan seed (wajib pada pemasangan pertama):
   ```bash
   docker compose exec api pnpm --filter @espyro/api db:migrate
   docker compose exec api pnpm --filter @espyro/api db:seed
   ```
   Seed juga mengunggah gambar dan model catatan Knowledge ke MinIO. Saat memperbarui server lama, jalankan `db:migrate` sebelum `db:seed`.
5. Buka aplikasi dan masuk dengan akun bawaan:
   - Web: `http://localhost:8080`
   - Cek kesehatan API: `http://localhost:8080/api/v1/health`
   - MinIO Console (hanya untuk admin atau lewat Tailscale): `http://localhost:9001`

---

### Cara 3: Development dengan PostgreSQL dan MinIO

1. Pasang dependensi dan build package bersama:
   ```bash
   pnpm install
   pnpm --filter @espyro/shared build
   ```
2. Jalankan database dan storage saja:
   ```bash
   docker compose up -d postgres minio
   ```
3. Salin file environment **ke folder `apps/api`**, karena API dan seed membacanya dari sana:
   - Windows PowerShell: `Copy-Item .env.example apps/api/.env`
   - Linux atau macOS: `cp .env.example apps/api/.env`

   Di Windows, ubah `PYTHON_BIN=python3` menjadi `PYTHON_BIN=python`.
4. Jalankan migrasi dan seed:
   ```bash
   pnpm db:migrate
   pnpm db:seed
   ```
5. Jalankan API dan web di dua terminal:
   ```bash
   pnpm dev:api
   ```
   ```bash
   pnpm dev:web
   ```
6. Buka `http://localhost:5173`. Web meneruskan `/api` ke port `3001`.

---

### Parser log penerbangan (opsional, Cara 1 dan 3)

Untuk membaca file `.bin` dan `.tlog`, pasang Python 3.10 atau lebih baru, lalu:

- Windows PowerShell:
  ```powershell
  python -m venv services/log-parser/.venv
  services/log-parser/.venv/Scripts/python.exe -m pip install -r services/log-parser/requirements.txt
  ```
- Linux atau macOS:
  ```bash
  python3 -m venv services/log-parser/.venv
  services/log-parser/.venv/bin/python -m pip install -r services/log-parser/requirements.txt
  ```

Cukup sekali. Cara 1 menemukan `.venv` itu sendiri, jadi tinggal jalankan ulang `pnpm dev:api:local`. Untuk Cara 3, isi `PYTHON_BIN` di `apps/api/.env` dengan path **lengkap** executable Python di dalam `.venv`. Pada Cara 2 parser sudah terpasang di image.

Parser juga bisa dijalankan langsung, tanpa web, untuk melihat isi satu log dalam bentuk JSON:

- Windows PowerShell:
  ```powershell
  services/log-parser/.venv/Scripts/python.exe services/log-parser/parse_log.py --file "docs/flight-log/nama-file.BIN"
  ```
- Linux atau macOS:
  ```bash
  services/log-parser/.venv/bin/python services/log-parser/parse_log.py --file "docs/flight-log/nama-file.BIN"
  ```

| Angka | Sumber di log `.bin` |
| :--- | :--- |
| Time on Air, jarak, range, kecepatan | `GPS` (kecepatan darat, dihitung saat bergerak minimal 2 m/s) |
| Max Altitude | `POS.RelHomeAlt`, dihitung dari home |
| Post-Landing (V) | `BAT.Volt` terakhir di log |
| mAh | `BAT.CurrTot`. Kosong jika arus tidak terekam (`BATT_MONITOR` bukan 4) atau sensornya macet di satu angka |
| RSSI dan LQ minimum | `RAD` dari receiver ELRS mode MAVLink, selama terbang saja. Receiver lain hanya mengisi LQ (`RSSI.RXLQ`) |

### Masalah yang sering muncul

| Gejala | Penyebab dan solusi |
| :--- | :--- |
| `Cannot find package '@espyro/shared'` | Jalankan `pnpm --filter @espyro/shared build`. |
| Port `3001` sudah dipakai | API lain masih berjalan. Hentikan dulu. |
| `DATABASE_URL is required to run seed.` | File `apps/api/.env` belum dibuat (Cara 3, langkah 3). |
| Login gagal setelah password diubah di `.env` | Seed tidak mengubah password akun yang sudah ada. Pakai password lama. |

---

### Pengujian dan build produksi

```bash
pnpm typecheck
pnpm test
python -m unittest discover -s services/log-parser/tests -v
pnpm build
```

---

## Hasil Verifikasi Terakhir (25 Des 2026)

- **Otomatis:** typecheck 3 package, build web beserta service worker, 40 tes Vitest (`api` 27, `web` 8, `shared` 5), dan 4 tes Python parser log lolos.
- **Browser:** alur utama diklik langsung, termasuk pre-flight sampai flight selesai, quick log baterai, catatan, undangan, Settings, dan antrean offline.
- **Role:** tampilan Leader, Division Leader, dan Member diperiksa sesuai hak akses.
- **Tampilan:** halaman pada lebar `1440px`, `768px`, dan `390px` tanpa scroll horizontal.
- **Belum diuji:** HP sungguhan, scan QR dengan kamera asli, upload log `.tlog` lewat UI, dan Cara 2 (Docker). Upload `.bin` lewat UI diuji 26 Des 2026 dengan empat log LELA asli.
