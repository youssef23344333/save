const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'safebrowser.db');
const db = new Database(DB_PATH);

// Enable WAL mode for performance
db.pragma('journal_mode = WAL');

// ─── Create Tables ────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    threshold REAL DEFAULT 0.7,
    blur_strength INTEGER DEFAULT 20,
    block_porn INTEGER DEFAULT 1,
    block_sexy INTEGER DEFAULT 1,
    block_hentai INTEGER DEFAULT 1,
    block_drawing INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS detections (
    id TEXT PRIMARY KEY,
    url TEXT,
    result TEXT,
    categories TEXT,
    is_nsfw INTEGER DEFAULT 0,
    source TEXT DEFAULT 'manual',
    detected_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS blocked_sites (
    domain TEXT PRIMARY KEY,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Insert default settings if not exists
const existing = db.prepare('SELECT id FROM settings WHERE id = 1').get();
if (!existing) {
  db.prepare(`INSERT INTO settings (id) VALUES (1)`).run();
}

// ─── Settings ─────────────────────────────────────────────────────────
function getSettings() {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get();
}

function updateSettings({ threshold, blur_strength, block_porn, block_sexy, block_hentai, block_drawing }) {
  db.prepare(`
    UPDATE settings SET
      threshold = COALESCE(?, threshold),
      blur_strength = COALESCE(?, blur_strength),
      block_porn = COALESCE(?, block_porn),
      block_sexy = COALESCE(?, block_sexy),
      block_hentai = COALESCE(?, block_hentai),
      block_drawing = COALESCE(?, block_drawing),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `).run(threshold, blur_strength, block_porn, block_sexy, block_hentai, block_drawing);
}

// ─── Detections ───────────────────────────────────────────────────────
function saveDetection({ id, url, result, categories, is_nsfw, source }) {
  db.prepare(`
    INSERT OR REPLACE INTO detections (id, url, result, categories, is_nsfw, source)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, url, result, categories, is_nsfw ? 1 : 0, source || 'manual');
}

function getHistory(limit = 50) {
  return db.prepare('SELECT * FROM detections ORDER BY detected_at DESC LIMIT ?').all(limit);
}

function clearHistory() {
  db.prepare('DELETE FROM detections').run();
}

function getStats() {
  const total = db.prepare('SELECT COUNT(*) as count FROM detections').get().count;
  const blocked = db.prepare('SELECT COUNT(*) as count FROM detections WHERE is_nsfw = 1').get().count;
  const today = db.prepare(`
    SELECT COUNT(*) as count FROM detections 
    WHERE DATE(detected_at) = DATE('now')
  `).get().count;
  const todayBlocked = db.prepare(`
    SELECT COUNT(*) as count FROM detections 
    WHERE is_nsfw = 1 AND DATE(detected_at) = DATE('now')
  `).get().count;

  // By day (last 7 days)
  const byDay = db.prepare(`
    SELECT DATE(detected_at) as date,
           COUNT(*) as total,
           SUM(is_nsfw) as blocked
    FROM detections
    WHERE detected_at >= DATE('now', '-7 days')
    GROUP BY DATE(detected_at)
    ORDER BY date ASC
  `).all();

  return { total, blocked, today, todayBlocked, byDay, safe: total - blocked };
}

// ─── Blocked Sites ────────────────────────────────────────────────────
function getBlockedSites() {
  return db.prepare('SELECT * FROM blocked_sites ORDER BY added_at DESC').all();
}

function addBlockedSite(domain) {
  db.prepare('INSERT OR IGNORE INTO blocked_sites (domain) VALUES (?)').run(domain);
}

function removeBlockedSite(domain) {
  db.prepare('DELETE FROM blocked_sites WHERE domain = ?').run(domain);
}

module.exports = {
  getSettings, updateSettings,
  saveDetection, getHistory, clearHistory, getStats,
  getBlockedSites, addBlockedSite, removeBlockedSite
};
