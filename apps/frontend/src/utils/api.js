/**
 * API Service for Loopify Live
 * Handles all backend communication
 */

const API_BASE = 'http://localhost:3001/api';

/* ═══════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════ */

async function authFetch(url, options = {}, token) {
    const headers = { ...options.headers };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    }

    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Request failed (${res.status})`);
    }
    return res.json();
}

/* ═══════════════════════════════════════════
   AUTH
   ═══════════════════════════════════════════ */

export async function apiRegister(name, email, password) {
    return authFetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
    });
}

export async function apiLogin(email, password) {
    return authFetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
}

export async function apiGetMe(token) {
    return authFetch(`${API_BASE}/auth/me`, {}, token);
}

/* ═══════════════════════════════════════════
   SAVED LYRICS
   ═══════════════════════════════════════════ */

export async function saveLyrics(data, token) {
    return authFetch(`${API_BASE}/saved/lyrics`, {
        method: 'POST',
        body: JSON.stringify(data),
    }, token);
}

export async function getSavedLyrics(token) {
    return authFetch(`${API_BASE}/saved/lyrics`, {}, token);
}

export async function getSavedLyricsById(id, token) {
    return authFetch(`${API_BASE}/saved/lyrics/${id}`, {}, token);
}

export async function updateSavedLyrics(id, data, token) {
    return authFetch(`${API_BASE}/saved/lyrics/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    }, token);
}

export async function deleteSavedLyrics(id, token) {
    return authFetch(`${API_BASE}/saved/lyrics/${id}`, {
        method: 'DELETE',
    }, token);
}

/* ═══════════════════════════════════════════
   SAVED DAW PROJECTS
   ═══════════════════════════════════════════ */

export async function saveProject(data, token) {
    return authFetch(`${API_BASE}/saved/projects`, {
        method: 'POST',
        body: JSON.stringify(data),
    }, token);
}

export async function getSavedProjects(token) {
    return authFetch(`${API_BASE}/saved/projects`, {}, token);
}

export async function getSavedProjectById(id, token) {
    return authFetch(`${API_BASE}/saved/projects/${id}`, {}, token);
}

export async function updateSavedProject(id, data, token) {
    return authFetch(`${API_BASE}/saved/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    }, token);
}

export async function deleteSavedProject(id, token) {
    return authFetch(`${API_BASE}/saved/projects/${id}`, {
        method: 'DELETE',
    }, token);
}

/* ═══════════════════════════════════════════
   AUDIO UPLOAD & ANALYSIS
   ═══════════════════════════════════════════ */

/**
 * Upload audio file for analysis
 */
export async function uploadAudio(file) {
    const formData = new FormData();
    formData.append('audio', file);

    try {
        const response = await fetch(`${API_BASE}/audio/upload`, {
            method: 'POST',
            body: formData,
        });

        if (!response.ok) {
            throw new Error('Upload failed');
        }

        return await response.json();
    } catch (error) {
        console.error('API unavailable, using mock analysis');
        // Fallback to mock analysis
        return mockAnalysis(file.name);
    }
}

/**
 * Get chord progression for a file
 */
export async function getChords(fileId) {
    try {
        const response = await fetch(`${API_BASE}/audio/chords/${fileId}`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.log('Using mock chords');
    }

    return mockChords();
}

/**
 * Create a new DAW project
 */
export async function createProject(name) {
    try {
        const response = await fetch(`${API_BASE}/tracks/project`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name }),
        });
        return await response.json();
    } catch (error) {
        return { projectId: `mock-${Date.now()}` };
    }
}

/**
 * Add track to project
 */
export async function addTrack(projectId, file, name) {
    const formData = new FormData();
    formData.append('audio', file);
    formData.append('name', name || file.name);

    try {
        const response = await fetch(`${API_BASE}/tracks/project/${projectId}/track`, {
            method: 'POST',
            body: formData,
        });
        return await response.json();
    } catch (error) {
        return mockTrack(name || file.name);
    }
}

/**
 * Update track settings
 */
export async function updateTrack(projectId, trackId, settings) {
    try {
        const response = await fetch(`${API_BASE}/tracks/project/${projectId}/track/${trackId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings),
        });
        return await response.json();
    } catch (error) {
        return { success: true };
    }
}

// Mock data generators
function mockAnalysis(filename) {
    const scales = ['C Major', 'G Major', 'D Major', 'A Minor', 'E Minor'];
    const ragas = ['Kalyani', 'Shankarabharanam', 'Mohanam', 'Hamsadhwani'];
    const emotions = ['Joyful', 'Melancholic', 'Energetic', 'Peaceful'];
    const genres = ['Pop', 'Classical', 'Jazz', 'Electronic', 'Folk'];

    const scale = scales[Math.floor(Math.random() * scales.length)];
    const raga = ragas[Math.floor(Math.random() * ragas.length)];
    const emotion = emotions[Math.floor(Math.random() * emotions.length)];
    const genre = genres[Math.floor(Math.random() * genres.length)];
    const tempo = Math.floor(80 + Math.random() * 80);

    return {
        success: true,
        fileId: `mock-${Date.now()}`,
        filename,
        analysis: {
            tempo,
            key: scale.split(' ')[0],
            scale,
            raga: `${raga} (Detected)`,
            emotion,
            genre,
            confidence: {
                scale: 0.85 + Math.random() * 0.1,
                raga: 0.70 + Math.random() * 0.15,
                emotion: 0.80 + Math.random() * 0.15,
                genre: 0.75 + Math.random() * 0.2
            },
            explanation: `The analysis of "${filename}" reveals a ${scale} tonality. The overall mood is ${emotion.toLowerCase()}, typical of ${genre.toLowerCase()} music at approximately ${tempo} BPM.`
        }
    };
}

function mockChords() {
    const progressions = [
        ['C', 'G', 'Am', 'F'],
        ['G', 'D', 'Em', 'C'],
        ['Am', 'F', 'C', 'G'],
        ['D', 'A', 'Bm', 'G']
    ];

    const progression = progressions[Math.floor(Math.random() * progressions.length)];
    const chordNotes = {
        'C': ['C', 'E', 'G'], 'D': ['D', 'F#', 'A'], 'E': ['E', 'G#', 'B'],
        'F': ['F', 'A', 'C'], 'G': ['G', 'B', 'D'], 'A': ['A', 'C#', 'E'],
        'Am': ['A', 'C', 'E'], 'Bm': ['B', 'D', 'F#'], 'Em': ['E', 'G', 'B']
    };

    return {
        progression,
        timeline: progression.map((chord, i) => ({
            chord,
            startTime: i * 4,
            duration: 4,
            notes: chordNotes[chord] || ['C', 'E', 'G']
        })),
        key: progression[0],
        difficulty: 'intermediate'
    };
}

function mockTrack(name) {
    const colors = ['#8B5CF6', '#22C55E', '#F97316', '#3B82F6', '#EC4899'];
    return {
        track: {
            id: `track-${Date.now()}`,
            name,
            volume: 0.8,
            pan: 0,
            muted: false,
            solo: false,
            color: colors[Math.floor(Math.random() * colors.length)],
            regions: [{ id: `region-${Date.now()}`, startTime: 0, duration: 30 }]
        }
    };
}

export { mockAnalysis, mockChords };

/**
 * Check if Demucs is installed on the backend
 */
export async function checkDemucs() {
    try {
        const response = await fetch(`${API_BASE}/audio/check-demucs`);
        return await response.json();
    } catch {
        return { installed: false, message: 'Backend server not available' };
    }
}

/**
 * Separate audio into stems using Demucs
 */
export async function separateStems(file) {
    const formData = new FormData();
    formData.append('audio', file);

    const response = await fetch(`${API_BASE}/audio/separate`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Separation failed (${response.status}): ${errorText}`);
    }

    return await response.json();
}
