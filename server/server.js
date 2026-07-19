import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDB } from './db.js';
import authRouter from './routes/auth.js';
import slotsRouter from './routes/slots.js';
import analyticsRouter from './routes/analytics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize database
initDB().catch(err => {
  console.error('Failed to initialize database:', err);
});

// Mounting modular routes
app.use('/api/auth', authRouter);
app.use('/api/slots', slotsRouter);
app.use('/api/analytics', analyticsRouter);

// Serve frontend build output in production
const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
