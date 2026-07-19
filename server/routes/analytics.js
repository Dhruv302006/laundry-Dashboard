import express from 'express';
import { dbAll, dbGet } from '../db.js';
import { syncSlotStatus } from '../helpers/sync.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    await syncSlotStatus();
    
    // Total runs completed
    const completedCount = await dbGet("SELECT COUNT(*) as count FROM slots WHERE status = 'completed'");
    
    // Active machines count
    const activeCount = await dbGet("SELECT COUNT(*) as count FROM slots WHERE status = 'ongoing'");
    
    // Average wash duration
    const avgDuration = await dbGet("SELECT AVG(duration) as avg FROM slots WHERE duration IS NOT NULL AND duration > 0");

    // Load breakdown by machine number (from slots)
    const machineStats = await dbAll("SELECT wmNo, COUNT(*) as count FROM slots GROUP BY wmNo");

    // Peak hours mapping (group by slots' time strings)
    const peakHours = await dbAll(
      "SELECT time, COUNT(*) as count FROM slots WHERE status != 'cancelled' GROUP BY time ORDER BY count DESC LIMIT 8"
    );

    res.json({
      totalLoads: completedCount.count || 0,
      activeMachines: activeCount.count || 0,
      averageDuration: Math.round(avgDuration.avg || 30),
      machineStats: machineStats || [],
      peakHours: peakHours || []
    });
  } catch (err) {
    console.error('Database error computing analytics:', err);
    res.status(500).json({ error: 'Failed to calculate analytics metrics' });
  }
});

export default router;
