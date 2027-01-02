const crypto = require('crypto');
const { pool } = require('../config/db');
const { razorpay } = require('../config/razorpay');

async function createOrder(req, res) {
  const { group_id, payee_id, amount } = req.body;
  const settlementAmount = Number(amount);

  if (!group_id || !payee_id || !Number.isFinite(settlementAmount) || settlementAmount <= 0) {
    return res.status(400).json({ message: 'Group, payee, and a valid amount are required.' });
  }

  try {
    const [memberships] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [group_id, req.user.id]
    );
    if (memberships.length === 0) {
      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    const [payeeMemberships] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [group_id, payee_id]
    );
    if (payeeMemberships.length === 0) {
      return res.status(400).json({ message: 'The payee must belong to the group.' });
    }

    const order = await razorpay.orders.create({
      amount: Math.round(settlementAmount * 100),
      currency: 'INR',
      receipt: `sg_${Date.now()}`
    });

    const [result] = await pool.execute(
      `INSERT INTO transactions
        (group_id, from_user_id, to_user_id, amount, type, status, payment_method, razorpay_order_id)
       VALUES (?, ?, ?, ?, 'SETTLEMENT', 'PENDING', 'RAZORPAY', ?)`,
      [group_id, req.user.id, payee_id, settlementAmount, order.id]
    );

    return res.status(201).json({
      order,
      settlement_id: result.insertId,
      key_id: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error('Failed to create Razorpay order:', error);
    return res.status(500).json({ message: 'Failed to create payment order.' });
  }
}

async function verifyPayment(req, res) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ message: 'Razorpay payment details are required.' });
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex');

  if (expectedSignature !== razorpay_signature) {
    return res.status(400).json({ message: 'Invalid payment signature.' });
  }

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [transactions] = await connection.execute(
      `SELECT * FROM transactions
       WHERE razorpay_order_id = ? AND from_user_id = ?
       FOR UPDATE`,
      [razorpay_order_id, req.user.id]
    );

    if (transactions.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Payment order not found.' });
    }

    const transaction = transactions[0];
    if (transaction.status !== 'PENDING') {
      await connection.rollback();
      return res.status(400).json({ message: 'Payment order is not pending.' });
    }

    await connection.execute(
      `UPDATE transactions
       SET status = 'COMPLETED', razorpay_payment_id = ?, razorpay_signature = ?
       WHERE id = ?`,
      [razorpay_payment_id, razorpay_signature, transaction.id]
    );

    await connection.execute(
      `INSERT INTO settlements
        (group_id, payer_id, payee_id, amount, payment_method, reference_id, note)
       VALUES (?, ?, ?, ?, 'RAZORPAY', ?, 'Razorpay payment')`,
      [
        transaction.group_id,
        transaction.from_user_id,
        transaction.to_user_id,
        transaction.amount,
        razorpay_payment_id
      ]
    );

    await connection.commit();

    return res.json({
      message: 'Payment verified and settlement completed.',
      razorpay_payment_id
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Failed to verify Razorpay payment:', error);
    return res.status(500).json({ message: 'Failed to verify payment.' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

module.exports = { createOrder, verifyPayment };
