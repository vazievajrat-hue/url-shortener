const { Pool } = require('pg');

const connectionString = (process.env.DATABASE_URL || '').replace(/[?&]channel_binding=require/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

function generateShortCode(length = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { url } = req.body;
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'URL is required' });
  }

  try {
    new URL(url);
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  let shortCode = null;
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    shortCode = generateShortCode();
    try {
      await pool.query(
        'INSERT INTO links (short_code, original_url) VALUES ($1, $2)',
        [shortCode, url]
      );
      break;
    } catch (err) {
      if (err.code === '23505') {
        attempts++;
        continue;
      }
      console.error(err);
      return res.status(500).json({ error: 'Database error' });
    }
  }

  if (!shortCode) {
    return res.status(500).json({ error: 'Failed to generate unique code' });
  }

  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers.host;
  const shortUrl = `${proto}://${host}/${shortCode}`;
  res.status(200).json({ shortUrl });
};
