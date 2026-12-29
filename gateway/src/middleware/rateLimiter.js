const { pool } = require('../config/db');

const requestLog = new Map();

async function rateLimiter(req, res, next) {
  const fullPath = req.originalUrl.split('?')[0];
  const routeKey = `${req.method}:${fullPath}`;

  try {
    const [rules] = await pool.execute(
      'SELECT * FROM rate_limit_rules WHERE is_active = 1'
    );

    let rule = rules.find((item) => item.route_pattern === routeKey);

    if (!rule) {
      rule = rules.find((item) => item.route_pattern === '*');
    }

    if (!rule) {
      return next();
    }

    const clientKey = req.userId ? 'user-' + req.userId : req.ip;
    const logKey = `${clientKey}:${rule.route_pattern}`;
    const now = Date.now();
    const windowStart = now - rule.window_seconds * 1000;
    let timestamps = requestLog.get(logKey) || [];

    timestamps = timestamps.filter((timestamp) => timestamp > windowStart);

    if (timestamps.length >= rule.max_requests) {
      req.wasBlocked = true;
      const oldestTimestamp = timestamps[0];
      const retryAfterSeconds = Math.ceil(
        (oldestTimestamp + rule.window_seconds * 1000 - now) / 1000
      );

      return res.status(429).json({
        message: 'Too many requests. Please try again later.',
        limit: rule.max_requests,
        windowSeconds: rule.window_seconds,
        retryAfterSeconds
      });
    }

    timestamps.push(now);
    requestLog.set(logKey, timestamps);

    return next();
  } catch (error) {
    console.error('Failed to apply gateway rate limit:', error);
    return next();
  }
}

module.exports = rateLimiter;
