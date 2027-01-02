const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

async function register(req, res) {
  const { name, email, password, upi_id } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: 'Name, email, and password are required.'
    });
  }

  try {
    const [existingUsers] = await pool.execute(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({ message: 'Email already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const role = 'USER';
    const [result] = await pool.execute(
      `INSERT INTO users (name, email, upi_id, password_hash, role)
       VALUES (?, ?, ?, ?, ?)`,
      [name, email, upi_id || null, passwordHash, role]
    );

    const user = {
      id: result.insertId,
      name,
      email,
      upi_id: upi_id || null,
      role
    };

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({ token, user });
  } catch (error) {
    console.error('Failed to register user:', error);
    return res.status(500).json({ message: 'Failed to register user.' });
  }
}

async function login(req, res) {
  const { email, password } = req.body;

  try {
    const [users] = await pool.execute(
      'SELECT id, name, email, upi_id, password_hash, role FROM users WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const userRecord = users[0];
    const passwordMatches = await bcrypt.compare(password || '', userRecord.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      upi_id: userRecord.upi_id,
      role: userRecord.role
    };

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json({ token, user });
  } catch (error) {
    console.error('Failed to log in user:', error);
    return res.status(500).json({ message: 'Failed to log in.' });
  }
}

async function getMe(req, res) {
  try {
    const [users] = await pool.execute(
      `SELECT id, name, email, upi_id, role, created_at
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({ user: users[0] });
  } catch (error) {
    console.error('Failed to get user profile:', error);
    return res.status(500).json({ message: 'Failed to load user profile.' });
  }
}

async function updateProfile(req, res) {
  const { name, upi_id } = req.body;

  try {
    const [users] = await pool.execute(
      'SELECT name, upi_id FROM users WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const updatedName = name === undefined ? users[0].name : name;
    const updatedUpiId = upi_id === undefined ? users[0].upi_id : upi_id;

    await pool.execute(
      'UPDATE users SET name = ?, upi_id = ? WHERE id = ?',
      [updatedName, updatedUpiId, req.user.id]
    );

    const [updatedUsers] = await pool.execute(
      `SELECT id, name, email, upi_id, role, created_at
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    return res.json({ user: updatedUsers[0] });
  } catch (error) {
    console.error('Failed to update user profile:', error);
    return res.status(500).json({ message: 'Failed to update user profile.' });
  }
}

module.exports = { register, login, getMe, updateProfile };
