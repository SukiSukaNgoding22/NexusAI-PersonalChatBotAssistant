# Nexus AI — Personal AI Assistant

**Beyond Intelligence. Beyond Limits.**

Nexus AI adalah asisten AI personal berbasis web browser dengan antarmuka glassmorphism, visualisasi black hole interaktif di halaman Home, dukungan multi-provider AI dan **Router AI Lokal** (9Router, xRouter, CLIProxyAPI, LiteLLM, LM Studio, dll.) melalui backend proxy yang aman, memori personal, serta tools produktivitas bawaan.

---

## Fitur Utama

- **Home Interaktif**: Animasi Gargantua Black Hole 3D (drag mouse untuk rotasi 360°), mode **Kurangi Lag** (*Normal*, *Ringan*, *Statis*), dan tipografi *typewriter* halus.
- **Chat AI Lengkap**:
  - **SSE Streaming** real-time dengan tombol **Stop**, **Regenerate**, **Edit & Kirim Ulang**, **Bookmark**, dan **TTS (Read Aloud)**.
  - **Multimodal**: Lampirkan gambar dan file teks/kode langsung ke percakapan, plus input suara (*Web Speech API*).
  - **Markdown & Syntax Highlighting**: Dukungan tabel, blockquote, daftar, `***bold-italic***`, dan blok kode dengan pewarnaan sintaks ringan serta tombol salin.
  - **Custom Personas / Specialized Agents**: Preset agen khusus (*General*, *Coding Reviewer*, *Writing Editor*, *Study & English Tutor*, *Deep Researcher*) serta dukungan membuat persona kustom dengan system prompt & temperature sendiri.
  - **Live Preview / Artifact Panel**: Tombol **Preview** pada blok kode `html`, `svg`, dan `mermaid` untuk merender visual langsung di panel samping yang terisolasi (*sandboxed iframe*).
  - **Context Window Meter & Ringkas Konteks**: Indikator estimasi token aktif terhadap batas model + tombol **Ringkas Konteks** untuk memadatkan obrolan panjang.
  - **Riwayat Cerdas**: Ringkasan konteks/judul otomatis berbasis topik obrolan, pencarian riwayat, pin, rename, dan ekspor Markdown/JSON.
- **Tools & Produktivitas**:
  - **Web Search** (`/web <kata kunci>`) dan **URL Reader** otomatis saat mengirim tautan.
  - **Notes & Tasks** drawer dengan slash command `/note` & `/task` serta penyimpanan otomatis dari respons AI.
  - **Library / Knowledge Base**: Simpan dokumen lokal (`.md`, `.txt`, kode) dengan pencocokan konteks otomatis (*local RAG*), pesan yang di-bookmark, serta galeri artifact HTML/SVG/Mermaid & lampiran.
  - **Memory Hub**: Pusat pengelolaan memori personal (tambah, edit, filter, jeda injeksi ke AI), daftar ringkasan thread, dan pratinjau konteks aktif.
  - **Quick Search & Command Palette** (`Ctrl+K`) langsung dari sidebar kiri dan pintasan chat baru (`Ctrl+Shift+N`).
- **Multi-Provider Backend Proxy & Router AI Lokal**:
  - **Koneksi Router Lokal (`+ Tambah Router Lokal` & `Scan Router Lokal`)**:
    - Auto-scan port router lokal di `127.0.0.1` dan preset cepat untuk **9Router** (`:20128`), **xRouter** (`:8800` / `:8080`), **CLIProxyAPI** (`:8317`), **LocalRouter** (`:3625`), **LiteLLM Proxy** (`:4000`), **LM Studio** (`:1234`), **vLLM** (`:8000`), maupun endpoint OpenAI-compatible lokal/LAN kustom.
    - Mendukung deteksi model otomatis (`/v1/models`), API Key opsional, Custom Headers opsional, serta tautan cepat ke dashboard router lokal.
  - Mendukung juga **Google Gemini**, **OpenAI**, **Anthropic Claude**, **OpenRouter**, **Groq**, **Ollama (lokal)**, **Custom OpenAI-compatible**, dan **Mock**.
  - API key dan konfigurasi router tersimpan di sisi server (opsional terenkripsi **AES-256-GCM**) dan tidak pernah dikirim mentah ke frontend.
  - Dilengkapi **Rate Limiter**, **SSRF Protection** multi-hop redirect + batas ukuran respons 1.5 MB, serta default bind ke `127.0.0.1`.
- **Tampilan & Personalisasi**:
  - 3 tema terintegrasi (**Default Ungu**, **Dark**, **Light**).
  - Penyimpanan **IndexedDB** dengan debouncing saat streaming agar performa tetap ringan.
  - Responsif untuk desktop maupun mobile (`< sm`) serta dukungan **PWA** (*manifest* + *Service Worker*).

---

## Struktur Proyek

```text
Nexus/
├── public/                 # Aset publik, manifest PWA, dan Service Worker (sw.js)
├── scripts/                # Skrip utilitas (dev-all.mjs)
├── server/                 # Backend Proxy (Express + TypeScript)
│   └── src/
│       ├── config/         # Konfigurasi environment (PORT, HOST, CORS, API keys)
│       ├── middleware/     # Error handler & Rate Limiter
│       ├── providers/      # Adaptor provider, localRouters (scan/preset), helpers, title, store
│       └── routes/         # /api/health, /api/providers, /api/chat, /api/tools
├── src/                    # Frontend (Vite + React 18 + TypeScript + Tailwind v4)
│   ├── app/                # Root App, ErrorBoundary, dan pendaftaran SW
│   ├── components/         # Layout (FloatingNav, WorkspaceHeader) & UI (Markdown, Palette)
│   ├── features/           # Home, Chat, Library, Memory, Settings, User
│   ├── services/           # Klien API, Artifacts, IndexedDB, Knowledge, Memory, Tools
│   ├── store/              # Store Settings, User, Persona, Knowledge, Notes & Tasks
│   └── styles/             # Tailwind, tema Default/Dark/Light, dan animasi
└── tests/                  # Unit test otomatis (node:test)
```

---

## Instalasi & Menjalankan Lokal

### Prasyarat
- **Node.js 20+** (disarankan Node.js 22/24)
- **npm**

### 1. Pasang Dependensi

```bash
npm install
npm --prefix server install
```

### 2. Konfigurasi Environment (Opsional)

Salin contoh file environment jika ingin mengatur variabel secara manual:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

Variabel penting di `server/.env`:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Alamat bind backend proxy (aman untuk lokal) |
| `PORT` | `3001` | Port backend proxy |
| `CORS_ORIGIN` | `http://localhost:5173` | Origin frontend yang diizinkan CORS |
| `AI_PROVIDER` | `mock` | Provider default bila belum disetel lewat UI |
| `NEXUS_PROXY_TOKEN` | *(kosong)* | Token opsional autentikasi proxy (cocokkan di **User -> Account & Security**) |
| `NEXUS_ENCRYPTION_KEY` | *(kosong)* | Kunci opsional untuk enkripsi AES-256-GCM API key |
| `RATE_LIMIT_RPM` | `60` | Batas maksimum request per menit per IP untuk `/api/chat` & `/api/tools` |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / dll. | *(kosong)* | API key provider (bisa juga diatur lewat UI **Settings -> AI Providers**) |

### 3. Jalankan Frontend & Backend Sekaligus

```bash
npm run dev:all
```

Atau jalankan di dua terminal terpisah:

```bash
npm run dev:server
npm run dev
```

Buka browser ke `http://localhost:5173`.

> **Catatan Windows PowerShell**: Jika execution policy memblokir `npm.ps1`, gunakan `npm.cmd` (misalnya `npm.cmd run dev:all`).

---

## Perintah Penting

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev:all` | Menjalankan backend proxy (`3001`) dan frontend Vite (`5173`) bersamaan |
| `npm run build:all` | Build TypeScript + produksi untuk frontend dan backend |
| `npm test` | Build backend & menjalankan seluruh unit test (`node:test`) |
| `npm run typecheck` | Pengecekan tipe TypeScript frontend |

---

## Pintasan Keyboard & Slash Commands

- `Ctrl + K` — Buka Command Palette
- `Ctrl + Shift + N` — Mulai percakapan baru
- `/web <query>` — Cari informasi terbaru dari web
- `/note <judul> | <isi>` — Simpan catatan ke Notes & Tasks
- `/task <tugas>` — Tambah tugas ke daftar to-do
- `/ringkas <teks>` · `/kode <kebutuhan>` · `/translate <teks>` — Preset prompt cepat

---

## Catatan Keamanan

- Jangan pernah meng-commit file `.env`, `server/.env`, atau `server/.nexus-providers.json` (semuanya sudah masuk `.gitignore`).
- Secara default server hanya mendengarkan di `127.0.0.1`. Ubah `HOST=0.0.0.0` hanya jika memang diperlukan di jaringan tepercaya.
- Untuk keamanan ekstra penyimpanan API key lokal, isi `NEXUS_ENCRYPTION_KEY` di `server/.env`.
