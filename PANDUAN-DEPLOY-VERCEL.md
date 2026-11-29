# Panduan Deploy NABIL AI ke Vercel

Panduan ini sesuai keputusan versi pertama NABIL:
- Semua orang dapat langsung chat tanpa login.
- Riwayat percakapan tersimpan di browser masing-masing.
- Belum menggunakan database.
- Gemini API key hanya berada di server.

## A. Siapkan API Key Gemini

1. Buka https://aistudio.google.com/apikey.
2. Login dengan akun Google.
3. Buat API key untuk Gemini Developer API.
4. Salin API key dan simpan secara pribadi.
5. Jangan tempelkan API key di file `public/app.js`, `index.html`, atau repository GitHub.

Model default project adalah `gemini-3.8-flash`. Pastikan model tersebut tersedia pada project Google AI Studio Anda dan periksa kuota Free Tier. Anda dapat mengganti nilai `GEMINI_MODEL` di Vercel jika perlu.

## B. Upload source code ke GitHub

1. Ekstrak `nabil-ai.zip`.
2. Buka https://github.com dan buat repository baru, misalnya `nabil-ai`.
3. Pilih Private atau Public sesuai keinginan. Repository Private lebih disarankan.
4. Upload isi folder `nabil-ai` ke repository. Pastikan `package.json`, `server.js`, `public/`, dan file panduan berada di root repository.
5. Pastikan file `.env` tidak ikut diunggah. Yang boleh diunggah adalah `.env.example`.

Alternatif menggunakan Git melalui terminal, dari dalam folder project:

```bash
git init
git add .
git commit -m "Initial NABIL AI Vercel deployment"
git branch -M main
git remote add origin https://github.com/USERNAME/nabil-ai.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub Anda.

## C. Import repository ke Vercel

1. Buka https://vercel.com/new.
2. Login atau daftar menggunakan akun Vercel.
3. Hubungkan akun GitHub jika diminta.
4. Pilih repository `nabil-ai` lalu klik Import.
5. Periksa pengaturan project. Untuk project Express ini, Vercel umumnya mendeteksi Express secara otomatis.
6. Jangan mengisi Build Command atau Output Directory secara manual kecuali Vercel meminta.

## D. Tambahkan Environment Variables

Sebelum deploy, buka bagian Environment Variables dan tambahkan:

| Key | Value |
|---|---|
| `GEMINI_API_KEY` | Tempel API key dari Google AI Studio |
| `GEMINI_MODEL` | `gemini-3.8-flash` |

Pilih environment Production. Anda juga dapat memilih Preview dan Development jika akan menguji deployment preview.

Jangan menambahkan awalan `VITE_` atau `NEXT_PUBLIC_` pada API key. API key harus tetap menjadi environment variable server-side.

## E. Deploy

1. Klik Deploy.
2. Tunggu proses build dan deployment selesai.
3. Buka URL yang diberikan Vercel, misalnya `https://nabil-ai-xxxx.vercel.app`.
4. Uji endpoint kesehatan dengan membuka `https://DOMAIN-ANDA/api/health`.
5. Pastikan respons menampilkan `"ok": true` dan `"configured": true`.
6. Coba kirim pesan di halaman utama.

Jika Anda mengubah Environment Variables setelah deploy, lakukan redeploy agar deployment terbaru menggunakan nilai tersebut.

## F. Jika terjadi kendala

Jika Anda menggunakan paket source code revisi, route halaman utama sudah diarahkan ke `/index.html`, dan parameter `temperature` yang tidak kompatibel dengan Gemini 3.8 Flash sudah dihapus. Upload perubahan ini ke repository lalu tunggu Vercel membuat deployment baru.


- `configured: false`: periksa nama variable harus tepat `GEMINI_API_KEY`, lalu redeploy.
- `401`: API key tidak valid atau model tidak tersedia untuk project tersebut.
- `429`: kuota atau rate limit Gemini tercapai. Tunggu reset kuota dan cek AI Studio.
- `500`: buka Vercel > Project > Logs untuk melihat error server tanpa membagikan API key.
- Halaman terbuka tetapi CSS/JavaScript tidak tampil: pastikan folder `public/` ada di root repository dan berisi `index.html`, `styles.css`, serta `app.js`.

## G. Hal yang perlu dipahami sebelum membagikan URL

- Siapa pun yang memiliki URL dapat menggunakan NABIL tanpa akun.
- Semua pengguna memakai kuota API key milik pemilik aplikasi.
- Riwayat chat berada di browser/perangkat pengunjung, bukan di server. Riwayat tidak ikut berpindah ketika pengunjung berganti perangkat atau browser.
- Rate limiter bawaan adalah perlindungan awal berbasis memori proses, bukan pembatas global yang kuat untuk semua instance serverless. Jika NABIL mulai ramai, pasang rate limiter bersama (Redis/KV) atau proteksi WAF.
- Paket gratis Vercel dan Gemini mempunyai batas penggunaan. Periksa dashboard Vercel dan Google AI Studio secara berkala.
- Free Tier Gemini memiliki kebijakan pemrosesan data tersendiri. Jangan mengirim data pribadi/sensitif.
