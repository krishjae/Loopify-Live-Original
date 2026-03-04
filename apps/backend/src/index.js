import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import audioRoutes from './routes/audio.js';
import tracksRoutes from './routes/tracks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true
}));
app.use(express.json());

// Serve separated stems as static files
app.use('/separated', express.static(path.join(__dirname, '../separated')));

// Routes
app.use('/api/audio', audioRoutes);
app.use('/api/tracks', tracksRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
    console.log(`🎵 Loopify Live API running on http://localhost:${PORT}`);
});
