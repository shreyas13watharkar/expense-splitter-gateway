const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const {
  createExpense,
  getGroupExpenses
} = require('../controllers/expenseController');

const router = express.Router();

router.use(authMiddleware);

router.post('/', upload.single('receipt'), createExpense);
router.get('/group/:groupId', getGroupExpenses);

module.exports = router;
