const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const authRoutes = require('./routes/authRoutes');
const groupRoutes = require('./routes/groupRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const settlementRoutes = require('./routes/settlementRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'expense-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/settlements', settlementRoutes);
app.use('/api/payments', paymentRoutes);

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ message: error.message });
  }

  if (error.message === 'Only JPEG, PNG, WebP images and PDF files are allowed.') {
    return res.status(400).json({ message: error.message });
  }

  console.error('Unhandled API error:', error);
  return res.status(500).json({ message: 'Internal server error.' });
});

const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`Expense API listening on port ${port}`);
});
