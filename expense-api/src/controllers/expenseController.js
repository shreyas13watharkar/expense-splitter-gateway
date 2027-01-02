const { pool } = require('../config/db');
const { uploadBufferToCloudinary } = require('../config/cloudinary');

function getSplitUserId(split) {
  if (typeof split === 'number' || typeof split === 'string') {
    return Number(split);
  }

  return Number(split.user_id || split.id);
}

async function createExpense(req, res) {
  let {
    group_id,
    title,
    amount,
    split_type,
    splits,
    paid_by
  } = req.body;

  if (!group_id || !title || amount === undefined) {
    return res.status(400).json({
      message: 'Group, title, and amount are required.'
    });
  }

  if (typeof splits === 'string') {
    try {
      splits = JSON.parse(splits);
    } catch (error) {
      return res.status(400).json({ message: 'Splits must be valid JSON.' });
    }
  }

  const expenseAmount = Number(amount);
  const expenseSplitType = split_type || 'EQUAL';
  const payerId = paid_by ? Number(paid_by) : req.user.id;

  if (!Number.isFinite(expenseAmount) || expenseAmount <= 0) {
    return res.status(400).json({ message: 'Amount must be greater than zero.' });
  }

  if (expenseSplitType !== 'EQUAL' && expenseSplitType !== 'EXACT') {
    return res.status(400).json({ message: 'Split type must be EQUAL or EXACT.' });
  }

  try {
    const [memberships] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [group_id, req.user.id]
    );

    if (memberships.length === 0) {
      const [groups] = await pool.execute(
        'SELECT id FROM `groups` WHERE id = ?',
        [group_id]
      );

      if (groups.length === 0) {
        return res.status(404).json({ message: 'Group not found.' });
      }

      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    let splitRows = [];

    if (expenseSplitType === 'EQUAL') {
      let userIds;

      if (splits === undefined || splits === null || splits.length === 0) {
        const [members] = await pool.execute(
          'SELECT user_id FROM group_members WHERE group_id = ?',
          [group_id]
        );
        userIds = members.map((member) => member.user_id);
      } else if (Array.isArray(splits)) {
        userIds = splits.map(getSplitUserId);
      } else {
        return res.status(400).json({ message: 'Splits must be an array.' });
      }

      if (userIds.length === 0 || userIds.some((userId) => !userId)) {
        return res.status(400).json({ message: 'At least one valid split member is required.' });
      }

      const [members] = await pool.execute(
        `SELECT user_id FROM group_members
         WHERE group_id = ? AND user_id IN (${userIds.map(() => '?').join(',')})`,
        [group_id, ...userIds]
      );

      if (members.length !== userIds.length) {
        return res.status(400).json({ message: 'Every split user must belong to the group.' });
      }

      const totalCents = Math.round(expenseAmount * 100);
      const baseCents = Math.floor(totalCents / userIds.length);
      const remainderCents = totalCents - baseCents * userIds.length;

      splitRows = userIds.map((userId, index) => ({
        user_id: userId,
        amount_owed: (baseCents + (index < remainderCents ? 1 : 0)) / 100
      }));
    } else {
      if (!Array.isArray(splits) || splits.length === 0) {
        return res.status(400).json({ message: 'Exact splits are required.' });
      }

      splitRows = splits.map((split) => ({
        user_id: getSplitUserId(split),
        amount_owed: Number(
          split.owed_amount === undefined ? split.amount_owed : split.owed_amount
        )
      }));

      if (splitRows.some((split) => !split.user_id || !Number.isFinite(split.amount_owed))) {
        return res.status(400).json({ message: 'Each exact split needs a user_id and owed_amount.' });
      }

      const splitTotal = splitRows.reduce((total, split) => total + split.amount_owed, 0);

      if (Math.abs(splitTotal - expenseAmount) > 0.01) {
        return res.status(400).json({ message: 'Exact split amounts must add up to the expense amount.' });
      }

      const userIds = splitRows.map((split) => split.user_id);
      const [members] = await pool.execute(
        `SELECT user_id FROM group_members
         WHERE group_id = ? AND user_id IN (${userIds.map(() => '?').join(',')})`,
        [group_id, ...userIds]
      );

      if (members.length !== userIds.length) {
        return res.status(400).json({ message: 'Every split user must belong to the group.' });
      }
    }

    const [payerMembership] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [group_id, payerId]
    );

    if (payerMembership.length === 0) {
      return res.status(400).json({ message: 'The payer must belong to the group.' });
    }

    let receiptUrl = null;
    let receiptPublicId = null;

    if (req.file) {
      const uploadResult = await uploadBufferToCloudinary(
        req.file.buffer,
        'splitgateway/receipts'
      );
      receiptUrl = uploadResult.url;
      receiptPublicId = uploadResult.publicId;
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [expenseResult] = await connection.execute(
        `INSERT INTO expenses
          (group_id, paid_by, title, amount, split_type, receipt_url, receipt_public_id, expense_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())`,
        [group_id, payerId, title, expenseAmount, expenseSplitType, receiptUrl, receiptPublicId]
      );

      for (const split of splitRows) {
        await connection.execute(
          'INSERT INTO expense_splits (expense_id, user_id, amount_owed) VALUES (?, ?, ?)',
          [expenseResult.insertId, split.user_id, split.amount_owed]
        );
      }

      await connection.commit();

      return res.status(201).json({
        expense: {
          id: expenseResult.insertId,
          group_id: Number(group_id),
          paid_by: payerId,
          title,
          amount: expenseAmount,
          split_type: expenseSplitType,
          receipt_url: receiptUrl,
          receipt_public_id: receiptPublicId,
          splits: splitRows
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Failed to create expense:', error);
    return res.status(500).json({ message: 'Failed to create expense.' });
  }
}

async function getGroupExpenses(req, res) {
  const { groupId } = req.params;

  try {
    const [memberships] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, req.user.id]
    );

    if (memberships.length === 0) {
      const [groups] = await pool.execute(
        'SELECT id FROM `groups` WHERE id = ?',
        [groupId]
      );

      if (groups.length === 0) {
        return res.status(404).json({ message: 'Group not found.' });
      }

      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    const [expenses] = await pool.execute(
      `SELECT e.*, u.name AS paid_by_name
       FROM expenses AS e
       INNER JOIN users AS u ON u.id = e.paid_by
       WHERE e.group_id = ?
       ORDER BY e.created_at DESC`,
      [groupId]
    );

    for (const expense of expenses) {
      const [splits] = await pool.execute(
        `SELECT es.user_id, u.name, es.amount_owed
         FROM expense_splits AS es
         INNER JOIN users AS u ON u.id = es.user_id
         WHERE es.expense_id = ?`,
        [expense.id]
      );
      expense.splits = splits;
    }

    return res.json({ expenses });
  } catch (error) {
    console.error('Failed to get group expenses:', error);
    return res.status(500).json({ message: 'Failed to load group expenses.' });
  }
}

module.exports = { createExpense, getGroupExpenses };
