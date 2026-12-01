'use strict';

const express = require('express');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, 'data', 'enquiries.json');
const IS_DEV = process.env.NODE_ENV === 'development';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

/* ---------- Security headers (no extra libraries) ---------- */
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': [
      "default-src 'self'",
      "img-src 'self' data:",
      "style-src 'self'",
      "font-src 'self'",
      "script-src 'self'",
      "connect-src 'self'",
      "form-action 'self'",
      "base-uri 'self'",
    ].join('; '),
  });
  next();
});

/* ---------- Gzip for text assets (cached in memory) ---------- */
const gzipCache = new Map();
const TEXT_TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };

app.get('*', (req, res, next) => {
  if (!/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return next();
  let rel;
  try { rel = decodeURIComponent(req.path); } catch { return next(); }
  if (rel.endsWith('/')) rel += 'index.html';
  else if (!path.extname(rel)) rel += '.html'; // clean URLs: /menu → menu.html
  const ext = path.extname(rel);
  if (!TEXT_TYPES[ext]) return next();
  const file = path.join(PUBLIC_DIR, path.normalize(rel));
  if (!file.startsWith(PUBLIC_DIR)) return next();

  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return next();
    const key = `${file}:${stat.mtimeMs}`;
    let entry = gzipCache.get(key);
    if (!entry) {
      const body = zlib.gzipSync(fs.readFileSync(file), { level: 9 });
      entry = { body, etag: `"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20)}"` };
      gzipCache.set(key, entry);
    }
    res.set({
      'Content-Type': TEXT_TYPES[ext],
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      ETag: entry.etag,
      'Cache-Control': cacheControlFor(ext),
    });
    if (req.headers['if-none-match'] === entry.etag) return res.status(304).end();
    res.send(entry.body);
  });
});

function cacheControlFor(ext) {
  if (IS_DEV || ext === '.html') return 'no-cache';
  if (ext === '.css' || ext === '.js') return 'public, max-age=86400, stale-while-revalidate=604800';
  return 'public, max-age=2592000';
}

app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  setHeaders: (res, filePath) => res.set('Cache-Control', cacheControlFor(path.extname(filePath))),
}));

/* ---------- Enquiry API ---------- */
const OCCASIONS = ['Birthday', 'Anniversary', 'Wedding / Engagement', 'Festival / Pooja', 'Family visit / gift box', 'Office or event order', 'Other'];
const SIZES = ['0.5 kg cake', '1 kg cake', '2 kg cake', '3 kg+ cake', 'Sweets / snacks boxes', 'Not sure yet'];

function validateEnquiry(body) {
  const errors = {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const data = {
    name: str(body.name).replace(/\s+/g, ' '),
    phone: str(body.phone),
    occasion: str(body.occasion),
    date: str(body.date),
    size: str(body.size),
    message: str(body.message),
  };

  if (data.name.length < 2) errors.name = 'Please tell us your name.';
  else if (data.name.length > 60) errors.name = 'Name must be 60 characters or fewer.';
  else if (!/^[\p{L}\p{M} .'-]+$/u.test(data.name)) errors.name = 'Please use letters only in your name.';

  // Indian mobile: optional +91 / 0 prefix, then 10 digits starting 6-9.
  const digits = data.phone.replace(/[\s()-]/g, '');
  const m = digits.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  if (!data.phone) errors.phone = 'We need your phone number to confirm the order.';
  else if (!m) errors.phone = 'Please enter a valid 10-digit mobile number.';
  else data.phone = `+91${m[1]}`;

  if (!OCCASIONS.includes(data.occasion)) errors.occasion = 'Please choose an occasion.';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
    errors.date = 'Please pick the date you need the cake.';
  } else {
    const picked = new Date(`${data.date}T00:00:00+05:30`);
    const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00+05:30');
    const days = Math.round((picked - today) / 86400000);
    if (Number.isNaN(days)) errors.date = 'Please pick a valid date.';
    else if (days < 1) errors.date = 'Please pick tomorrow or a later date.';
    else if (days > 180) errors.date = 'We take bookings up to 6 months ahead.';
  }

  if (!SIZES.includes(data.size)) errors.size = 'Please choose a cake size or order type.';
  if (data.message.length > 500) errors.message = 'Please keep your message under 500 characters.';

  return { data, errors, valid: Object.keys(errors).length === 0 };
}

// Serialise writes so concurrent requests never clobber the JSON file.
let writeQueue = Promise.resolve();
function saveEnquiry(record) {
  writeQueue = writeQueue.then(async () => {
    let list = [];
    try {
      list = JSON.parse(await fsp.readFile(DATA_FILE, 'utf8'));
      if (!Array.isArray(list)) list = [];
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('enquiries.json unreadable, starting a new list:', e.message);
    }
    list.push(record);
    await fsp.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const tmp = `${DATA_FILE}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify(list, null, 2));
    await fsp.rename(tmp, DATA_FILE);
  });
  return writeQueue;
}

// Tiny in-memory rate limit: 5 enquiries per IP per 10 minutes.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

app.post('/api/enquiry',
  express.json({ limit: '10kb' }),
  express.urlencoded({ extended: false, limit: '10kb' }),
  async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    // Honeypot: real people never fill the hidden "website" field.
    if (body.website) return res.status(200).json({ ok: true, message: 'Thank you! We will call you shortly.' });

    if (rateLimited(req.ip)) {
      return res.status(429).json({ ok: false, message: 'Too many requests. Please WhatsApp us instead.' });
    }

    const { data, errors, valid } = validateEnquiry(body);
    if (!valid) {
      return res.status(422).json({ ok: false, message: 'Please fix the highlighted fields.', errors });
    }

    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data, source: req.get('referer') || null };
    try {
      await saveEnquiry(record);
    } catch (e) {
      console.error('Failed to save enquiry:', e);
      return res.status(500).json({ ok: false, message: 'Sorry, something went wrong. Please WhatsApp or call us.' });
    }
    console.log(`New enquiry ${record.id}: ${data.name}, ${data.occasion} on ${data.date}`);
    res.status(201).json({
      ok: true,
      id: record.id,
      message: `Thank you, ${data.name.split(' ')[0]}! Your order request for ${data.date} is in. Our team will call you on ${data.phone} to confirm options and price.`,
    });
  });

// Malformed JSON and other errors on the API → JSON, not HTML.
app.use('/api', (err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    return res.status(400).json({ ok: false, message: 'Invalid request.' });
  }
  next(err);
});

app.use('/api', (req, res) => res.status(404).json({ ok: false, message: 'Not found.' }));
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));

if (require.main === module) {
  app.listen(PORT, () => console.log(`Bakery site running at http://localhost:${PORT}`));
}

module.exports = { app, validateEnquiry };
