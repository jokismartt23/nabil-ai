# NABIL AI

NABIL AI adalah aplikasi chatbot berbahasa Indonesia dengan antarmuka soft-pink. Aplikasi menggunakan Gemini API di sisi server, tidak meminta pengguna mendaftar/login, dan menyimpan riwayat percakapan pada browser masing-masing melalui `localStorage`.

## Arsitektur versi awal

- Frontend: HTML, CSS, JavaScript di folder `public/`.
- Backend: Node.js + Express.
- AI: Gemini Developer API melalui paket `@google/genai`.
- Riwayat: `localStorage` browser; tidak ada database.
- Hosting: Vercel (Express Function + static assets dari `public/`).
- API key: hanya disimpan sebagai Environment Variable di server/Vercel.

## Menjalankan secara lokal

Persyaratan: Node.js 20 atau lebih baru.

1. Ekstrak project.
2. Buka terminal di folder `nabil-ai`.
3. Jalankan `npm install`.
4. Salin `.env.example` menjadi `.env`.
5. Isi `GEMINI_API_KEY` di `.env`.
6. Jalankan `npm start`.
7. Buka `http://localhost:3000`.

Untuk auto-restart saat pengembangan: `npm run dev`.

## Deploy ke Vercel

Ikuti panduan lengkap pada file `PANDUAN-DEPLOY-VERCEL.md`.

Ringkasnya:
1. Push seluruh source code ke repository GitHub (jangan sertakan `.env`).
2. Import repository di https://vercel.com/new.
3. Tambahkan Environment Variables `GEMINI_API_KEY` dan `GEMINI_MODEL`.
4. Deploy.
5. Uji `https://DOMAIN-ANDA/api/health` dan pastikan `configured` bernilai `true`.

Vercel mengenali `server.js` sebagai entry point Express. Di Vercel, Express diekspor sebagai default export dan folder `public/` disajikan sebagai static assets oleh platform. Secara lokal, `npm start` tetap menjalankan server Express.

## Environment Variables

| Nama | Contoh | Wajib |
|---|---|---|
| `GEMINI_API_KEY` | API key dari Google AI Studio | Ya |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Tidak, sudah ada default |

## Fitur

- Chat dengan Gemini melalui backend.
- Tidak ada login/registrasi.
- Riwayat percakapan tersimpan di browser/perangkat yang sama.
- Percakapan baru dan daftar riwayat.
- Copy jawaban AI.
- Dark mode dan light mode.
- Responsif untuk desktop dan ponsel.
- Endpoint health check.
- Pembatasan permintaan sederhana di endpoint chat.

## Batasan dan keamanan penting

- Riwayat tidak tersinkron antar-browser atau antar-perangkat. Menghapus data situs/browser dapat menghapus riwayat.
- Pesan pengguna dikirim ke layanan Gemini untuk menghasilkan jawaban. NABIL tidak menyimpan pesan di database/server aplikasi. Jangan kirim data rahasia atau data pribadi yang sensitif.
- API key harus disimpan di `.env` lokal atau Environment Variables Vercel, bukan di `public/`, HTML, JavaScript frontend, atau GitHub.
- Rate limiter bawaan memakai memori proses. Ini membantu mengurangi spam, tetapi pada lingkungan serverless seperti Vercel bukan pembatas global yang persisten karena setiap instance dapat memiliki memori sendiri. Untuk penggunaan publik yang ramai, tambahkan layanan rate-limit bersama (misalnya Redis/KV) atau proteksi WAF sebelum membuka akses lebih luas.
- Kuota Gemini Free Tier terbatas dan dapat berubah. Jangan mengaktifkan billing jika targetnya tetap Rp0; periksa kuota dan kebijakan terbaru di Google AI Studio.
- Free Tier Gemini memiliki ketentuan pemrosesan data yang berbeda dari Paid Tier. Periksa kebijakan Google sebelum menggunakan data sensitif.
- Paket gratis Vercel dan Gemini memiliki batas pemakaian. Akses publik tidak berarti kapasitas tanpa batas.


## Catatan revisi deployment Vercel
- Route `/` mengarahkan pengunjung ke `/index.html` agar halaman utama tampil pada deployment Express Vercel.
- Parameter `temperature` dihapus dari konfigurasi Gemini 3.8 Flash karena model ini tidak mendukung parameter tersebut.
