const { pool } = require('../config/db');

async function getLogs(req, res) {
  try {
    const [logs] = await pool.execute(
      'SELECT * FROM gateway_logs ORDER BY created_at DESC LIMIT 100'
    );

    const [statsRows] = await pool.execute(
      `SELECT
        COUNT(*) AS totalRequests,
        SUM(was_blocked = 1) AS blockedRequests,
        ROUND(AVG(latency_ms)) AS avgLatencyMs
       FROM gateway_logs`
    );

    const stats = statsRows[0];

    return res.json({
      stats: {
        totalRequests: stats.totalRequests || 0,
        blockedRequests: stats.blockedRequests || 0,
        avgLatencyMs: stats.avgLatencyMs || 0
      },
      logs
    });
  } catch (error) {
    console.error('Failed to get gateway logs:', error);
    return res.status(500).json({ message: 'Failed to load gateway logs.' });
  }
}

async function getRules(req, res) {
  try {
    const [rules] = await pool.execute(
      'SELECT * FROM rate_limit_rules ORDER BY id ASC'
    );

    return res.json({ rules });
  } catch (error) {
    console.error('Failed to get rate limit rules:', error);
    return res.status(500).json({ message: 'Failed to load rate limit rules.' });
  }
}

async function updateRule(req, res) {
  const { id } = req.params;
  const { max_requests, window_seconds, is_active } = req.body;

  try {
    const [result] = await pool.execute(
      `UPDATE rate_limit_rules
       SET max_requests = ?, window_seconds = ?, is_active = ?
       WHERE id = ?`,
      [max_requests, window_seconds, is_active, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Rate limit rule not found.' });
    }

    const [rules] = await pool.execute(
      'SELECT * FROM rate_limit_rules WHERE id = ?',
      [id]
    );

    return res.json({ rule: rules[0] });
  } catch (error) {
    console.error('Failed to update rate limit rule:', error);
    return res.status(500).json({ message: 'Failed to update rate limit rule.' });
  }
}

module.exports = { getLogs, getRules, updateRule };
