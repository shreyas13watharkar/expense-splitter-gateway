const express = require('express');
const {
  getLogs,
  getRules,
  updateRule
} = require('../controllers/gatewayController');

const router = express.Router();

router.get('/logs', getLogs);
router.get('/rules', getRules);
router.put('/rules/:id', updateRule);

module.exports = router;
