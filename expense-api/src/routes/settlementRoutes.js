const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const {
  getGroupBalances,
  recordSettlement,
  getGroupSettlements
} = require('../controllers/settlementController');

const router = express.Router();

router.use(authMiddleware);

router.get('/group/:groupId/balances', getGroupBalances);
router.get('/group/:groupId', getGroupSettlements);
router.post('/', upload.single('proof'), recordSettlement);

module.exports = router;
