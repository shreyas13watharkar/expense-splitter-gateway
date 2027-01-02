const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  createGroup,
  getMyGroups,
  getGroupById,
  addMember
} = require('../controllers/groupController');

const router = express.Router();

router.use(authMiddleware);

router.post('/', createGroup);
router.get('/', getMyGroups);
router.get('/:groupId', getGroupById);
router.post('/:groupId/members', addMember);

module.exports = router;
