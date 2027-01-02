const { pool } = require('../config/db');
const { uploadBufferToCloudinary } = require('../config/cloudinary');
const { simplifyDebts } = require('../utils/debtSimplifier');

async function getGroupBalances(req, res) {
  const { groupId } = req.params;

  try {
    const [memberships] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, req.user.id]
    );

    if (memberships.length === 0) {
      const [groups] = await pool.execute('SELECT id FROM `groups` WHERE id = ?', [groupId]);
      if (groups.length === 0) {
        return res.status(404).json({ message: 'Group not found.' });
      }
      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    const [members] = await pool.execute(
      `SELECT u.id AS user_id, u.name, u.email, u.upi_id
       FROM group_members AS gm
       INNER JOIN users AS u ON u.id = gm.user_id
       WHERE gm.group_id = ?`,
      [groupId]
    );

    const balancesByUser = new Map();
    for (const member of members) {
      balancesByUser.set(member.user_id, {
        ...member,
        net_balance: 0
      });
    }

    const [paidExpenses] = await pool.execute(
      `SELECT paid_by AS user_id, SUM(amount) AS total
       FROM expenses WHERE group_id = ? GROUP BY paid_by`,
      [groupId]
    );
    for (const row of paidExpenses) {
      const balance = balancesByUser.get(row.user_id);
      if (balance) {
        balance.net_balance += Number(row.total);
      }
    }

    const [owedExpenses] = await pool.execute(
      `SELECT es.user_id, SUM(es.amount_owed) AS total
       FROM expense_splits AS es
       INNER JOIN expenses AS e ON e.id = es.expense_id
       WHERE e.group_id = ?
       GROUP BY es.user_id`,
      [groupId]
    );
    for (const row of owedExpenses) {
      const balance = balancesByUser.get(row.user_id);
      if (balance) {
        balance.net_balance -= Number(row.total);
      }
    }

    const [settlements] = await pool.execute(
      `SELECT payer_id, payee_id, SUM(amount) AS total
       FROM settlements
       WHERE group_id = ?
       GROUP BY payer_id, payee_id`,
      [groupId]
    );
    for (const settlement of settlements) {
      const payer = balancesByUser.get(settlement.payer_id);
      const payee = balancesByUser.get(settlement.payee_id);
      if (payer) {
        payer.net_balance += Number(settlement.total);
      }
      if (payee) {
        payee.net_balance -= Number(settlement.total);
      }
    }

    const balances = Array.from(balancesByUser.values()).map((balance) => ({
      ...balance,
      net_balance: Number(balance.net_balance.toFixed(2))
    }));

    return res.json({
      balances,
      suggested_settlements: simplifyDebts(balances)
    });
  } catch (error) {
    console.error('Failed to get group balances:', error);
    return res.status(500).json({ message: 'Failed to load group balances.' });
  }
}

async function recordSettlement(req, res) {
  const { group_id, payee_id, amount, payment_method, notes } = req.body;
  const settlementAmount = Number(amount);
  const selectedPaymentMethod = payment_method || 'UPI';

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

    let proofUrl = null;
    let proofPublicId = null;
    if (req.file) {
      const uploadResult = await uploadBufferToCloudinary(
        req.file.buffer,
        'splitgateway/proofs'
      );
      proofUrl = uploadResult.url;
      proofPublicId = uploadResult.publicId;
    }

    const [result] = await pool.execute(
      `INSERT INTO settlements
        (group_id, payer_id, payee_id, amount, payment_method, proof_url, proof_public_id, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [group_id, req.user.id, payee_id, settlementAmount, selectedPaymentMethod, proofUrl, proofPublicId, notes || null]
    );

    return res.status(201).json({
      settlement: {
        id: result.insertId,
        group_id: Number(group_id),
        payer_id: req.user.id,
        payee_id: Number(payee_id),
        amount: settlementAmount,
        payment_method: selectedPaymentMethod,
        proof_url: proofUrl,
        proof_public_id: proofPublicId,
        note: notes || null
      }
    });
  } catch (error) {
    console.error('Failed to record settlement:', error);
    return res.status(500).json({ message: 'Failed to record settlement.' });
  }
}

async function getGroupSettlements(req, res) {
  const { groupId } = req.params;

  try {
    const [memberships] = await pool.execute(
      'SELECT user_id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, req.user.id]
    );
    if (memberships.length === 0) {
      const [groups] = await pool.execute('SELECT id FROM `groups` WHERE id = ?', [groupId]);
      if (groups.length === 0) {
        return res.status(404).json({ message: 'Group not found.' });
      }
      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    const [settlements] = await pool.execute(
      `SELECT s.*, payer.name AS payer_name, payee.name AS payee_name
       FROM settlements AS s
       INNER JOIN users AS payer ON payer.id = s.payer_id
       INNER JOIN users AS payee ON payee.id = s.payee_id
       WHERE s.group_id = ?
       ORDER BY s.settled_at DESC`,
      [groupId]
    );

    return res.json({ settlements });
  } catch (error) {
    console.error('Failed to get group settlements:', error);
    return res.status(500).json({ message: 'Failed to load group settlements.' });
  }
}

module.exports = { getGroupBalances, recordSettlement, getGroupSettlements };
