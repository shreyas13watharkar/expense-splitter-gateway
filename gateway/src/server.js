const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');
const gatewayRoutes = require('./routes/gatewayRoutes');
const jwtExtractor = require('./middleware/jwtExtractor');
const trafficLogger = require('./middleware/trafficLogger');
const rateLimiter = require('./middleware/rateLimiter');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();

app.use(cors());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'api-gateway' });
});

app.use('/gateway', express.json(), gatewayRoutes);

app.use(
  '/api',
  jwtExtractor,
  trafficLogger,
  rateLimiter,
  createProxyMiddleware({
    target: process.env.TARGET_API_URL || 'http://localhost:5000',
    changeOrigin: true,
    pathRewrite: (path) => `/api${path}`
  })
);

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`API gateway listening on port ${port}`);
});
