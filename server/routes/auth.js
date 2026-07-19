import express from 'express';
import jwt from 'jsonwebtoken';
import { dbGet, dbRun } from '../db.js';
import { decodeGoogleCredential } from '../helpers/jwt.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'iith_laundry_super_secret_secret';

// Google authentication endpoint
router.post('/google', async (req, res) => {
  const { credential } = req.body;
  if (!credential) {
    return res.status(400).json({ error: 'Google credential token is required' });
  }

  const payload = decodeGoogleCredential(credential);
  if (!payload) {
    return res.status(400).json({ error: 'Invalid Google credential token' });
  }

  const userId = payload.sub; // unique Google ID
  const fullName = payload.name || payload.email || 'Google User';
  const firstName = fullName.split(/\s+|_|\./)[0];
  const email = payload.email;
  const avatar = payload.picture || '';

  try {
    // Check if user exists
    let user = await dbGet('SELECT * FROM users WHERE id = ?', [userId]);
    if (!user) {
      await dbRun(
        'INSERT INTO users (id, name, email, avatar) VALUES (?, ?, ?, ?)',
        [userId, firstName, email, avatar]
      );
      user = { id: userId, name: firstName, email, avatar };
    }

    // Generate JWT token
    const token = jwt.sign({ id: user.id, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar } });
  } catch (err) {
    console.error('Database error in google auth:', err);
    res.status(500).json({ error: 'Server error processing auth request' });
  }
});

// Guest authentication endpoint
router.post('/guest', async (req, res) => {
  const { name } = req.body;
  const username = name || 'Guest Student';
  const guestId = 'guest_' + Math.random().toString(36).substring(2, 11);

  try {
    // Register temporary guest in DB
    await dbRun(
      'INSERT INTO users (id, name, email, avatar) VALUES (?, ?, ?, ?)',
      [guestId, username, 'guest@iith.ac.in', '']
    );

    const token = jwt.sign({ id: guestId, name: username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: guestId, name: username, email: 'guest@iith.ac.in', avatar: '' } });
  } catch (err) {
    console.error('Database error in guest auth:', err);
    res.status(500).json({ error: 'Server error creating guest session' });
  }
});

export default router;
