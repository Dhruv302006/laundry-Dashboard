import express from 'express';
import { dbAll, dbRun, dbGet } from '../db.js';
import { authenticateJWT } from '../middleware/auth.js';
import { syncSlotStatus } from '../helpers/sync.js';

const router = express.Router();

// Get all slots
router.get('/', async (req, res) => {
  try {
    await syncSlotStatus();
    const slots = await dbAll('SELECT * FROM slots ORDER BY created_at DESC');
    res.json(slots);
  } catch (err) {
    console.error('Database error fetching slots:', err);
    res.status(500).json({ error: 'Failed to fetch slots data' });
  }
});

// Create booking slot
router.post('/', authenticateJWT, async (req, res) => {
  const { roomNo, hostel, floor, wmNo, time } = req.body;

  if (!roomNo || !hostel || !floor || !wmNo || !time) {
    return res.status(400).json({ error: 'Please supply all reservation inputs' });
  }

  try {
    await syncSlotStatus();

    // Check duplicate reservation slots in 'booked' status for the same hardware
    const conflict = await dbGet(
      "SELECT id FROM slots WHERE status = 'booked' AND hostel = ? AND floor = ? AND wmNo = ? AND time = ?",
      [hostel, floor, wmNo, time]
    );

    if (conflict) {
      return res.status(409).json({ error: 'This specific machine slot is already reserved.' });
    }

    const expiryTime = Date.now() + 10 * 60 * 1000; // 10-minute slot activation limit

    const result = await dbRun(
      `INSERT INTO slots (user_id, name, roomNo, hostel, floor, wmNo, time, status, expiryTime) 
       VALUES (?, ?, ?, ?, ?, ?, ?, 'booked', ?)`,
      [req.user.id, req.user.name, roomNo, hostel, parseInt(floor), wmNo, time, expiryTime]
    );

    const newSlot = await dbGet('SELECT * FROM slots WHERE id = ?', [result.id]);
    res.status(201).json(newSlot);
  } catch (err) {
    console.error('Database error booking slot:', err);
    res.status(500).json({ error: 'Failed to record slot booking' });
  }
});

// Activate / Start cycle run
router.post('/:id/start', authenticateJWT, async (req, res) => {
  const { id } = req.params;
  const { duration } = req.body;

  const durationMinutes = parseInt(duration);
  if (!durationMinutes || isNaN(durationMinutes) || durationMinutes <= 0) {
    return res.status(400).json({ error: 'Please specify a valid cycle runtime duration.' });
  }

  try {
    const slot = await dbGet('SELECT * FROM slots WHERE id = ?', [id]);
    if (!slot) {
      return res.status(404).json({ error: 'Slot configuration not found.' });
    }

    if (slot.status !== 'booked') {
      return res.status(400).json({ error: 'Only booked/queued slots can be activated.' });
    }

    const cycleEndTime = Date.now() + durationMinutes * 60 * 1000;
    const startTimeDisplay = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const endTimeDisplay = new Date(cycleEndTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    await dbRun(
      `UPDATE slots 
       SET status = 'ongoing', duration = ?, cycleEndTime = ?, startTimeDisplay = ?, endTimeDisplay = ? 
       WHERE id = ?`,
      [durationMinutes, cycleEndTime, startTimeDisplay, endTimeDisplay, id]
    );

    const updatedSlot = await dbGet('SELECT * FROM slots WHERE id = ?', [id]);
    res.json(updatedSlot);
  } catch (err) {
    console.error('Database error starting cycle:', err);
    res.status(500).json({ error: 'Failed to initiate machine run cycle' });
  }
});

// Cancel booking slot
router.post('/:id/cancel', authenticateJWT, async (req, res) => {
  const { id } = req.params;

  try {
    const slot = await dbGet('SELECT * FROM slots WHERE id = ?', [id]);
    if (!slot) {
      return res.status(404).json({ error: 'Slot not found.' });
    }

    // Set slot status to 'cancelled' so it is visible in history
    await dbRun("UPDATE slots SET status = 'cancelled', expiryTime = NULL, cycleEndTime = NULL WHERE id = ?", [id]);
    const updatedSlot = await dbGet('SELECT * FROM slots WHERE id = ?', [id]);
    res.json(updatedSlot);
  } catch (err) {
    console.error('Database error cancelling slot:', err);
    res.status(500).json({ error: 'Failed to cancel slot' });
  }
});

export default router;
