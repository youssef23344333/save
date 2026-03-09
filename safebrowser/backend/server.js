import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Multer - store in memory for analysis
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend/public')));

// ─── NSFW Detection via NsfwSpy API (free, no key needed) ───────────────────
async function detectNSFW(imageBuffer, mimeType = 'image/jpeg') {
  try {
    // Use NsfwJS via CDN-based inference - we'll use a public API
    // Fallback: use DeepAI free NSFW detector
    const FormData = (await import('form-data')).default;
    const axios = (await import('axios')).default;
    
    const form = new FormData();
    form.append('image', imageBuffer, {
      filename: 'image.jpg',
      contentType: mimeType
    });

    const response = await axios.post('https://api.deepai.org/api/nsfw-detector', form, {
      headers: {
        ...form.getHeaders(),
        'api-key': 'quickstart-QUdJIGlzIGF3ZXNvbWU' // DeepAI free key
      },
      timeout: 15000
    });

    const score = response.data?.output?.nsfw_score ?? 0;
    return {
      score: Math.round(score * 100),
      isNSFW: score > 0.6,
      label: score > 0.8 ? 'explicit' : score > 0.6 ? 'suggestive' : 'safe',
      raw: response.data
    };
  } catch (err) {
    console.error('Detection error:', err.message);
    // Return safe if API fails
    return { score: 0, isNSFW: false, label: 'unknown', error: err.message };
  }
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

// Analyze image by URL
app.post('/api/analyze/url', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'URL required' });

  try {
    const axios = (await import('axios')).default;
    const imgRes = await axios.get(url, { 
      responseType: 'arraybuffer',
      timeout: 10000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    
    const buffer = Buffer.from(imgRes.data);
    const contentType = imgRes.headers['content-type'] || 'image/jpeg';
    const result = await detectNSFW(buffer, contentType);
    
    res.json({ url, ...result });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch or analyze image', details: err.message });
  }
});

// Analyze image by upload
app.post('/api/analyze/upload', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Image file required' });
  
  const result = await detectNSFW(req.file.buffer, req.file.mimetype);
  res.json({ filename: req.file.originalname, ...result });
});

// Analyze multiple URLs (batch)
app.post('/api/analyze/batch', async (req, res) => {
  const { urls } = req.body;
  if (!urls || !Array.isArray(urls)) return res.status(400).json({ error: 'URLs array required' });
  if (urls.length > 20) return res.status(400).json({ error: 'Max 20 URLs per batch' });

  const axios = (await import('axios')).default;
  
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const imgRes = await axios.get(url, { responseType: 'arraybuffer', timeout: 8000 });
      const result = await detectNSFW(Buffer.from(imgRes.data));
      return { url, ...result };
    })
  );

  const output = results.map((r, i) => 
    r.status === 'fulfilled' 
      ? r.value 
      : { url: urls[i], error: r.reason.message, score: 0, isNSFW: false }
  );

  res.json({ total: urls.length, results: output });
});

// Stats endpoint (simple in-memory for demo)
let stats = { analyzed: 0, flagged: 0, safe: 0 };

app.get('/api/stats', (req, res) => {
  res.json({ ...stats, uptime: Math.floor(process.uptime()) });
});

// Serve frontend for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});

app.listen(PORT, () => {
  console.log(`✅ SafeBrowser API running on port ${PORT}`);
  console.log(`🔗 http://localhost:${PORT}`);
});
