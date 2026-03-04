# 🎵 LOOPIFY LIVE

**AI-Powered Music Intelligence Platform**

Upload any song and instantly unlock chords, scale insights, and interactive instrument guides — all powered by cutting-edge AI. Analyze, learn, and perform with a futuristic DAW built for musicians, producers, and learners.

---

## ✨ Features

### 🎵 AI Production Studio (`/production`)
- Upload audio and get instant AI analysis
- Detect **scale, key, raga, emotion, genre & tempo**
- Spectral analysis and audio feature extraction
- Human-readable explanation of musical properties

### 🎹 Interactive Learning (`/learning`)
- **Piano Keyboard** — Interactive keys with scale guide and note detection
- **Guitar Fretboard** — Visual chord shapes and fingering positions
- **Chord Library** — Browse chords by difficulty (beginner → advanced)
- **Practice Mode** — Follow along with chord progressions from uploaded tracks
- **Chord Tooltips** — Hover for notes, intervals, and fingering details

### 🎛️ Live Stage DAW (`/live-stage`)
- **Multi-track mixer** — Up to 12 tracks with volume, pan, mute, solo & fade controls
- **Timeline editor** — Drag, trim, split regions with continuous waveform visualization
- **Real-time intelligence** — Scale detection and live note display
- **AI Stem Separation** — Right-click any track → **Extract Stems** powered by [Demucs](https://github.com/facebookresearch/demucs)
  - Separates into **Vocals, Drums, Bass, Other**
  - Stems auto-load as new color-coded tracks

---

## 🏗️ Architecture

```
loopify-live/
└── apps/
    ├── frontend/          React + Vite + TailwindCSS
    ├── backend/           Node.js + Express API
    └── ml-service/        Python + FastAPI (AI analysis)
```

| Service | Port | Stack |
|---------|------|-------|
| **Frontend** | `5173` | React 18, Vite 5, TailwindCSS 3, React Router 6 |
| **Backend** | `3001` | Express 4, Multer, UUID, Demucs (Python subprocess) |
| **ML Service** | `8000` | FastAPI, librosa, NumPy, SciPy |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **Python** ≥ 3.9
- **pip** (Python package manager)

### 1. Clone the repo

```bash
git clone https://github.com/krishjae/LoopifyLive2.git
cd loopify-live
```

### 2. Install & run the Frontend

```bash
cd apps/frontend
npm install
npm run dev
# → http://localhost:5173
```

### 3. Install & run the Backend

```bash
cd apps/backend
npm install
npm run dev
# → http://localhost:3001
```

### 4. Install & run the ML Service

```bash
cd apps/ml-service
pip install fastapi uvicorn librosa numpy scipy
python main.py
# → http://localhost:8000
```

### 5. (Optional) Install Demucs for Stem Separation

```bash
pip install demucs torch torchaudio
```

Verify installation:
```bash
curl http://localhost:3001/api/audio/check-demucs
# → {"installed": true, "message": "Demucs is ready"}
```

---

## 📂 Project Structure

### Frontend (`apps/frontend/src/`)

```
pages/
├── Home.jsx             Landing page with hero & feature cards
├── Production.jsx       AI music analysis studio
├── Learning.jsx         Interactive instrument learning
└── LiveStage.jsx        DAW with mixer, timeline, stem separation

components/
├── Layout.jsx           App shell with navbar
├── Navbar.jsx           Navigation bar
├── Timeline.jsx         DAW timeline with canvas waveforms
├── MixerChannel.jsx     Individual track mixer controls
├── LiveIntelligence.jsx Real-time scale/note detection
├── PianoKeyboard.jsx    Interactive piano component
├── GuitarFretboard.jsx  Guitar chord visualization
├── ChordDisplay.jsx     Chord info cards
├── ChordPractice.jsx    Practice mode interface
├── ChordTooltip.jsx     Hover tooltip for chord details
├── DifficultySelector.jsx Chord difficulty filter
├── TrackContextMenu.jsx Right-click menu on timeline tracks
├── StemSeparationModal.jsx Progress UI for stem extraction
├── UploadBox.jsx        Audio file upload component
├── OrbitalCircles.jsx   Hero section animation
├── Card.jsx             Reusable card component
└── LoginModal.jsx       Auth modal

hooks/
├── useAudioEngine.js    Multi-track playback engine (Web Audio API)
├── useChordDetection.js Chord detection from audio
└── usePitchDetection.js Real-time pitch detection

utils/
├── api.js               Backend API functions
└── mockAnalyze.js       Mock data for development

data/
└── chordLibrary.js      Chord database (notes, fingerings, difficulty)
```

### Backend (`apps/backend/src/`)

```
routes/
├── audio.js             Upload, analysis, Demucs stem separation
└── tracks.js            DAW project & track management

index.js                 Express server, CORS, static file serving
```

### ML Service (`apps/ml-service/`)

```
analyzers/
├── audio_features.py    Feature extraction (spectral, tempo, RMS)
├── scale_detector.py    Scale & raga detection
├── emotion_genre.py     Emotion & genre classification
└── chord_detector.py    Chord progression detection

main.py                  FastAPI server with /analyze & /chords endpoints
```

---

## 🔌 API Endpoints

### Backend (`localhost:3001`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Server health check |
| `POST` | `/api/audio/upload` | Upload audio file |
| `GET` | `/api/audio/analysis/:fileId` | Get audio analysis |
| `GET` | `/api/audio/check-demucs` | Check Demucs installation |
| `POST` | `/api/audio/separate` | Separate audio into stems |
| `POST` | `/api/tracks/projects` | Create DAW project |
| `POST` | `/api/tracks/projects/:id/tracks` | Add track to project |
| `PUT` | `/api/tracks/:id/settings` | Update track settings |
| `DELETE` | `/api/tracks/:id` | Delete track |

### ML Service (`localhost:8000`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Service health check |
| `POST` | `/analyze` | Full AI audio analysis |
| `GET` | `/chords/{file_id}` | Get chord progression |

---

## 🎨 Design System

- **Theme**: Dark glassmorphism with violet/fuchsia accent gradients
- **Typography**: Inter (body), Space Grotesk (display), JetBrains Mono (code/data)
- **Colors**: Deep navy backgrounds (`#0A0A1B`), vibrant accent palette
- **Animations**: Smooth micro-animations, pulsing indicators, gradient glows

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite 5, TailwindCSS 3, Web Audio API |
| Backend | Node.js, Express 4, Multer |
| ML/AI | Python, FastAPI, librosa, Demucs (PyTorch) |
| Audio | Web Audio API, HTML5 Audio, Canvas waveforms |
| Routing | React Router v6 |
| Styling | TailwindCSS + custom CSS (glassmorphism, gradients) |

---

## 📝 License

This project is for educational and personal use.

---

<p align="center">
  Built with ❤️ by <strong>Krishnajith</strong>
</p>
