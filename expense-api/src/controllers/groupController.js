const { pool } = require('../config/db');

async function createGroup(req, res) {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ message: 'Group name is required.' });
  }

  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [groupResult] = await connection.execute(
      'INSERT INTO `groups` (name, description, created_by) VALUES (?, ?, ?)',
      [name, description || null, req.user.id]
    );

    await connection.execute(
      'INSERT INTO group_members (group_id, user_id) VALUES (?, ?)',
      [groupResult.insertId, req.user.id]
    );

    await connection.commit();

    return res.status(201).json({
      group: {
        id: groupResult.insertId,
        name,
        description: description || null,
        created_by: req.user.id
      }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Failed to create group:', error);
    return res.status(500).json({ message: 'Failed to create group.' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

async function getMyGroups(req, res) {
  try {
    const [groups] = await pool.execute(
      `SELECT g.*, COUNT(all_members.user_id) AS member_count
       FROM \`groups\` AS g
       INNER JOIN group_members AS my_membership
         ON my_membership.group_id = g.id AND my_membership.user_id = ?
       LEFT JOIN group_members AS all_members ON all_members.group_id = g.id
       GROUP BY g.id
       ORDER BY g.created_at DESC`,
      [req.user.id]
    );

    return res.json({ groups });
  } catch (error) {
    console.error('Failed to get groups:', error);
    return res.status(500).json({ message: 'Failed to load groups.' });
  }
}

async function getGroupById(req, res) {
  const { groupId } = req.params;

  try {
    const [groups] = await pool.execute(
      'SELECT * FROM `groups` WHERE id = ?',
      [groupId]
    );

    if (groups.length === 0) {
      return res.status(404).json({ message: 'Group not found.' });
    }

    const [memberships] = await pool.execute(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, req.user.id]
    );

    if (memberships.length === 0) {
      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    const [members] = await pool.execute(
      `SELECT u.id, u.name, u.email, u.upi_id,
        CASE WHEN u.id = g.created_by THEN 'ADMIN' ELSE 'MEMBER' END AS role
       FROM group_members AS gm
       INNER JOIN users AS u ON u.id = gm.user_id
       INNER JOIN \`groups\` AS g ON g.id = gm.group_id
       WHERE gm.group_id = ?
       ORDER BY u.name ASC`,
      [groupId]
    );

    return res.json({ group: { ...groups[0], members } });
  } catch (error) {
    console.error('Failed to get group:', error);
    return res.status(500).json({ message: 'Failed to load group.' });
  }
}

async function addMember(req, res) {
  const { groupId } = req.params;
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Email is required.' });
  }

  try {
    const [memberships] = await pool.execute(
      'SELECT id FROM group_members WHERE group_id = ? AND user_id = ?',
      [groupId, req.user.id]
    );

    if (memberships.length === 0) {
      return res.status(403).json({ message: 'You are not a member of this group.' });
    }

    const [users] = await pool.execute(
      'SELECT id, name, email, upi_id FROM users WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const user = users[0];

    try {
      await pool.execute(
        'INSERT INTO group_members (group_id, user_id) VALUES (?, ?)',
        [groupId, user.id]
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'User is already a group member.' });
      }

      throw error;
    }

    return res.status(201).json({
      member: {
        id: user.id,
        name: user.name,
        email: user.email,
        upi_id: user.upi_id,
        role: 'MEMBER'
      }
    });
  } catch (error) {
    console.error('Failed to add group member:', error);
    return res.status(500).json({ message: 'Failed to add group member.' });
  }
}

module.exports = { createGroup, getMyGroups, getGroupById, addMember };
