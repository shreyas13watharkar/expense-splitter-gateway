const { pool } = require('../config/db');

function trafficLogger(req, res, next) {
  const startTime = Date.now();

  res.on('finish', async () => {
    const latencyMs = Date.now() - startTime;
    const fullPath = req.originalUrl.split('?')[0];

    try {
      await pool.execute(
        `INSERT INTO gateway_logs
          (user_id, ip_address, method, endpoint, status_code, latency_ms, was_blocked)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          req.userId || null,
          req.ip,
          req.method,
          fullPath,
          res.statusCode,
          latencyMs,
          req.wasBlocked ? 1 : 0
        ]
      );
    } catch (error) {
      console.error('Failed to write gateway traffic log:', error);
    }
  });

  next();
}

module.exports = trafficLogger;
