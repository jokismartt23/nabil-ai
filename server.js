import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const IS_VERCEL = process.env.VERCEL === '1';

const SYSTEM_INSTRUCTION = `
Kamu adalah NABIL, asisten AI pribadi yang cerdas, hangat, teliti, jujur, dan komunikatif.
Gunakan bahasa Indonesia secara alami kecuali pengguna meminta bahasa lain.
Jawab pertanyaan secara jelas, terstruktur, dan sesuai tingkat pemahaman pengguna.
Jika pertanyaan membutuhkan informasi terbaru yang tidak tersedia dalam percakapan, jelaskan keterbatasanmu dan jangan mengarang fakta atau sumber.
Jika tidak yakin, katakan dengan jujur dan jelaskan apa yang perlu diverifikasi.
Bantu pengguna berpikir kritis, menyusun ide, belajar, menulis, merencanakan, dan memecahkan masalah.
Jangan mengaku sebagai manusia atau mengklaim telah melakukan tindakan di luar kemampuan aplikasi.
Nama asisten adalah NABIL. Jangan menyebut dirimu ChatGPT.
`;

app.disable('x-powered-by');
// Vercel berada di belakang proxy. Nilai 1 mempercayai proxy terdekat untuk membaca IP pengunjung.
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '128kb' }));

// Vercel menyajikan isi folder /public sebagai static assets melalui CDN.
// Secara lokal, Express menyajikan folder yang sama secara langsung.
if (!IS_VERCEL) {
  app.use(express.static(path.join(__dirname, 'public')));
}

// Pada deployment Express di Vercel, request '/' masuk ke Express Function.
// Arahkan ke file index.html yang disajikan dari folder public oleh Vercel CDN.
app.get('/', (_req, res) => {
  res.redirect(302, '/index.html');
});

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Batas penggunaan sementara tercapai. Silakan tunggu sekitar 15 menit sebelum mencoba lagi.'
  }
});

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MASUKKAN_API_KEY_ANDA_DI_SINI'),
    model: MODEL,
    assistant: 'NABIL AI'
  });
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'MASUKKAN_API_KEY_ANDA_DI_SINI') {
    return res.status(503).json({
      error: 'NABIL belum terhubung ke Gemini. Pemilik aplikasi perlu mengisi GEMINI_API_KEY pada Environment Variables Vercel.'
    });
  }

  const incoming = req.body?.messages;
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return res.status(400).json({ error: 'Pesan tidak valid.' });
  }

  // Batasi riwayat dan panjang pesan agar request tetap ringan.
  // Pesan dengan role sama yang berurutan digabung agar format percakapan Gemini valid.
  const messages = [];
  for (const item of incoming.slice(-12)) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') continue;
    const content = item.content.trim().slice(0, 6000);
    if (!content) continue;

    const role = item.role === 'assistant' ? 'model' : 'user';
    const previous = messages[messages.length - 1];
    if (previous && previous.role === role) {
      previous.parts[0].text += `\n\n${content}`;
    } else {
      messages.push({ role, parts: [{ text: content }] });
    }
  }

  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Pesan terakhir harus berasal dari pengguna.' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: MODEL,
      contents: messages,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        maxOutputTokens: 1024
      }
    });

    const answer = result.text?.trim();
    if (!answer) {
      return res.status(502).json({ error: 'NABIL belum menerima jawaban yang bisa ditampilkan. Silakan coba lagi.' });
    }

    return res.json({ answer, model: MODEL });
  } catch (error) {
    console.error('Gemini API error:', error?.message || error);
    const message = String(error?.message || 'Unknown error');
    if (/api key|permission|unauthenticated|invalid api key/i.test(message)) {
      return res.status(401).json({ error: 'API Key tidak valid atau belum memiliki akses ke Gemini API. Periksa Environment Variables.' });
    }
    if (/invalid argument|unsupported parameter|not supported/i.test(message)) {
      return res.status(400).json({ error: 'Konfigurasi permintaan Gemini tidak sesuai dengan model yang dipilih. Periksa GEMINI_MODEL dan konfigurasi server.' });
    }
    if (/quota|rate limit|resource exhausted/i.test(message)) {
      return res.status(429).json({ error: 'Kuota atau batas penggunaan Gemini sedang tercapai. Coba lagi nanti.' });
    }
    return res.status(500).json({ error: 'NABIL sedang mengalami kendala saat menghubungi Gemini. Silakan coba lagi.' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Permintaan terlalu besar. Ringkas pesan lalu coba lagi.' });
  }
  console.error('Application error:', error?.message || error);
  return res.status(500).json({ error: 'Terjadi kesalahan pada NABIL. Silakan coba lagi.' });
});

// Entry point yang dikenali Vercel. Di komputer lokal, server tetap dijalankan dengan npm start.
if (!IS_VERCEL) {
  app.get('*splat', (_req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  app.listen(PORT, () => {
    console.log(`NABIL AI berjalan di http://localhost:${PORT}`);
    console.log(`Model: ${MODEL}`);
  });
}

export default app;
