const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  register,
  login,
  getMe,
  updateProfile
} = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authMiddleware, getMe);
router.put('/profile', authMiddleware, updateProfile);

module.exports = router;
