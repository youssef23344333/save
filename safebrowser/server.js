const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const multer = require('multer');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Multer for image uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

app.use(cors());
app.use(helmet({
  contentSecurityPolicy: false // allow CDN scripts
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ─── API: Get Settings ────────────────────────────────────────────────
app.get('/api/settings', (req, res) => {
  const settings = db.getSettings();
  res.json(settings);
});

// ─── API: Update Settings ─────────────────────────────────────────────
app.post('/api/settings', (req, res) => {
  const { threshold, blur_strength, block_porn, block_sexy, block_hentai, block_drawing } = req.body;
  db.updateSettings({ threshold, blur_strength, block_porn, block_sexy, block_hentai, block_drawing });
  res.json({ success: true, message: 'Settings saved' });
});

// ─── API: Get Stats ───────────────────────────────────────────────────
app.get('/api/stats', (req, res) => {
  const stats = db.getStats();
  res.json(stats);
});

// ─── API: Get Detection History ───────────────────────────────────────
app.get('/api/history', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const history = db.getHistory(limit);
  res.json(history);
});

// ─── API: Save Detection Result ───────────────────────────────────────
app.post('/api/detect/save', (req, res) => {
  const { url, result, categories, is_nsfw, source } = req.body;
  const id = uuidv4();
  db.saveDetection({ id, url, result, categories: JSON.stringify(categories), is_nsfw, source });
  res.json({ success: true, id });
});

// ─── API: Analyze Image from URL ─────────────────────────────────────
app.post('/api/analyze/url', async (req, res) => {
  const { imageUrl } = req.body;
  if (!imageUrl) return res.status(400).json({ error: 'No URL provided' });

  try {
    // Fetch image and return as base64 for client-side NSFW detection
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      timeout: 10000,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const base64 = Buffer.from(response.data).toString('base64');
    const contentType = response.headers['content-type'] || 'image/jpeg';
    res.json({ success: true, base64, contentType, dataUrl: `data:${contentType};base64,${base64}` });
  } catch (err) {
    res.status(400).json({ error: 'Failed to fetch image', details: err.message });
  }
});

// ─── API: Analyze Uploaded Image ─────────────────────────────────────
app.post('/api/analyze/upload', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const base64 = req.file.buffer.toString('base64');
  const contentType = req.file.mimetype;
  res.json({ success: true, base64, contentType, dataUrl: `data:${contentType};base64,${base64}` });
});

// ─── API: Blocked Sites ───────────────────────────────────────────────
app.get('/api/blocked-sites', (req, res) => {
  res.json(db.getBlockedSites());
});

app.post('/api/blocked-sites', (req, res) => {
  const { domain } = req.body;
  if (!domain) return res.status(400).json({ error: 'Domain required' });
  db.addBlockedSite(domain.toLowerCase().trim());
  res.json({ success: true });
});

app.delete('/api/blocked-sites/:domain', (req, res) => {
  db.removeBlockedSite(req.params.domain);
  res.json({ success: true });
});

// ─── API: Clear History ───────────────────────────────────────────────
app.delete('/api/history', (req, res) => {
  db.clearHistory();
  res.json({ success: true });
});

// ─── Serve Frontend ───────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`✅ Safe Browser running on port ${PORT}`);
});
