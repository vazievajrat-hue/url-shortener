const { Pool } = require('pg');

const connectionString = (process.env.DATABASE_URL || '').replace(/[?&]channel_binding=require/g, '');
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

module.exports = async (req, res) => {
  const code = req.query.code;
  if (!code) {
    return res.status(404).send('Not found');
  }

  try {
    const result = await pool.query(
      'SELECT original_url FROM links WHERE short_code = $1',
      [code]
    );
    if (result.rows.length === 0) {
      return res.status(404).send('Link not found');
    }
    res.writeHead(302, { Location: result.rows[0].original_url });
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
};
