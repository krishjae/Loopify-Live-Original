import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import SavedLyrics from '../models/SavedLyrics.js';
import SavedProject from '../models/SavedProject.js';

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

/* ═══════════════════════════════════════════
   LYRICS CRUD
   ═══════════════════════════════════════════ */

// Create / Save new lyrics
router.post('/lyrics', async (req, res) => {
    try {
        const { title, lyrics, scrollSpeed, fontSize } = req.body;
        if (!lyrics || !lyrics.trim()) {
            return res.status(400).json({ error: 'Lyrics content is required' });
        }
        const saved = await SavedLyrics.create({
            userId: req.user.id,
            title: title || 'Untitled',
            lyrics,
            scrollSpeed: scrollSpeed ?? 1,
            fontSize: fontSize ?? 20
        });
        res.status(201).json(saved);
    } catch (err) {
        console.error('Save lyrics error:', err);
        res.status(500).json({ error: 'Failed to save lyrics' });
    }
});

// List user's saved lyrics
router.get('/lyrics', async (req, res) => {
    try {
        const items = await SavedLyrics.find({ userId: req.user.id })
            .sort({ updatedAt: -1 })
            .select('title scrollSpeed fontSize createdAt updatedAt');
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch saved lyrics' });
    }
});

// Get single saved lyrics
router.get('/lyrics/:id', async (req, res) => {
    try {
        const item = await SavedLyrics.findOne({ _id: req.params.id, userId: req.user.id });
        if (!item) return res.status(404).json({ error: 'Not found' });
        res.json(item);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch lyrics' });
    }
});

// Update saved lyrics
router.put('/lyrics/:id', async (req, res) => {
    try {
        const { title, lyrics, scrollSpeed, fontSize } = req.body;
        const item = await SavedLyrics.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.id },
            { title, lyrics, scrollSpeed, fontSize },
            { new: true, runValidators: true }
        );
        if (!item) return res.status(404).json({ error: 'Not found' });
        res.json(item);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update lyrics' });
    }
});

// Delete saved lyrics
router.delete('/lyrics/:id', async (req, res) => {
    try {
        const item = await SavedLyrics.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!item) return res.status(404).json({ error: 'Not found' });
        res.json({ message: 'Deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete lyrics' });
    }
});

/* ═══════════════════════════════════════════
   DAW PROJECTS CRUD
   ═══════════════════════════════════════════ */

// Save new project
router.post('/projects', async (req, res) => {
    try {
        const { projectName, tracks } = req.body;
        if (!projectName) {
            return res.status(400).json({ error: 'Project name is required' });
        }
        const saved = await SavedProject.create({
            userId: req.user.id,
            projectName,
            tracks: tracks || []
        });
        res.status(201).json(saved);
    } catch (err) {
        console.error('Save project error:', err);
        res.status(500).json({ error: 'Failed to save project' });
    }
});

// List user's saved projects
router.get('/projects', async (req, res) => {
    try {
        const items = await SavedProject.find({ userId: req.user.id })
            .sort({ updatedAt: -1 })
            .select('projectName tracks createdAt updatedAt')
            .lean();

        // Add track count for listing
        const list = items.map(p => ({
            ...p,
            trackCount: p.tracks?.length || 0
        }));
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch projects' });
    }
});

// Get single project
router.get('/projects/:id', async (req, res) => {
    try {
        const item = await SavedProject.findOne({ _id: req.params.id, userId: req.user.id });
        if (!item) return res.status(404).json({ error: 'Not found' });
        res.json(item);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch project' });
    }
});

// Update project
router.put('/projects/:id', async (req, res) => {
    try {
        const { projectName, tracks } = req.body;
        const item = await SavedProject.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.id },
            { projectName, tracks },
            { new: true, runValidators: true }
        );
        if (!item) return res.status(404).json({ error: 'Not found' });
        res.json(item);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update project' });
    }
});

// Delete project
router.delete('/projects/:id', async (req, res) => {
    try {
        const item = await SavedProject.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!item) return res.status(404).json({ error: 'Not found' });
        res.json({ message: 'Deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete project' });
    }
});

export default router;
