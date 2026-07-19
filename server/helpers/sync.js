import { dbAll, dbRun } from '../db.js';

export const syncSlotStatus = async () => {
  const now = Date.now();
  
  // Booked slots expire in 10 minutes if not started
  const expiredBookings = await dbAll(
    "SELECT id, time FROM slots WHERE status = 'booked' AND expiryTime IS NOT NULL AND expiryTime < ?",
    [now]
  );
  for (const slot of expiredBookings) {
    await dbRun("UPDATE slots SET status = 'cancelled' WHERE id = ?", [slot.id]);
    console.log(`Auto-cancelled expired booking: Slot ID ${slot.id} (target time: ${slot.time})`);
  }

  // Ongoing slots complete when cycleEndTime is reached
  const completedCycles = await dbAll(
    "SELECT id, wmNo FROM slots WHERE status = 'ongoing' AND cycleEndTime IS NOT NULL AND cycleEndTime < ?",
    [now]
  );
  for (const slot of completedCycles) {
    await dbRun("UPDATE slots SET status = 'completed' WHERE id = ?", [slot.id]);
    console.log(`Auto-completed washing cycle: Slot ID ${slot.id} (Machine ${slot.wmNo})`);
  }
};
