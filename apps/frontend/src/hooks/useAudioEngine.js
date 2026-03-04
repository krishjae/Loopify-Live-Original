import { useState, useRef, useCallback, useEffect } from "react";

/**
 * Custom hook for managing multi-track audio playback
 * Uses HTML Audio elements for reliable playback + Web Audio API for waveform analysis
 */
export function useAudioEngine() {
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(60);
    const [waveformData, setWaveformData] = useState({});

    const tracksRef = useRef(new Map());
    const animationRef = useRef(null);
    const audioContextRef = useRef(null);

    // Get or create audio context (only for waveform analysis)
    const getAudioContext = useCallback(() => {
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }
        return audioContextRef.current;
    }, []);

    // Extract waveform peak data from audio buffer (min/max pairs for continuous waveform)
    const extractWaveform = useCallback((audioBuffer, sampleCount = 800) => {
        const channelData = audioBuffer.getChannelData(0);
        const blockSize = Math.floor(channelData.length / sampleCount);
        const peaks = [];

        for (let i = 0; i < sampleCount; i++) {
            let min = 1;
            let max = -1;
            const offset = i * blockSize;
            for (let j = 0; j < blockSize; j++) {
                const val = channelData[offset + j];
                if (val < min) min = val;
                if (val > max) max = val;
            }
            peaks.push(min, max);
        }

        const absMax = peaks.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
        return peaks.map(v => v / absMax);
    }, []);

    // Load audio file into a track
    const loadTrack = useCallback(async (trackId, file) => {
        try {
            // Create object URL for HTML Audio playback
            const objectUrl = URL.createObjectURL(file);
            const audio = new Audio(objectUrl);
            audio.preload = 'auto';

            // Wait for audio to be ready
            await new Promise((resolve, reject) => {
                audio.addEventListener('canplaythrough', resolve, { once: true });
                audio.addEventListener('error', reject, { once: true });
                audio.load();
            });

            const audioDuration = audio.duration;
            console.log(`✅ Track loaded: ${trackId}, duration: ${audioDuration.toFixed(1)}s`);

            // Extract waveform data using Web Audio API (analysis only)
            try {
                const context = getAudioContext();
                const arrayBuffer = await file.arrayBuffer();
                const audioBuffer = await context.decodeAudioData(arrayBuffer);
                const waveform = extractWaveform(audioBuffer);
                setWaveformData(prev => ({ ...prev, [trackId]: waveform }));
            } catch (e) {
                console.warn("Waveform extraction failed (audio will still play):", e);
            }

            // Store track data
            tracksRef.current.set(trackId, {
                audio,
                objectUrl,
                duration: audioDuration,
                volume: 0.8,
                pan: 0,
                muted: false,
                solo: false,
                fadeIn: 0,
                fadeOut: 0
            });

            // Set initial volume
            audio.volume = 0.8;

            // Update project duration to longest track
            if (audioDuration > duration) {
                setDuration(audioDuration);
            }

            return { success: true, duration: audioDuration };
        } catch (error) {
            console.error("Failed to load track:", error);
            return { success: false, error };
        }
    }, [duration, getAudioContext, extractWaveform]);

    // Start playback on all tracks
    const play = useCallback(() => {
        const tracks = tracksRef.current;
        if (tracks.size === 0) return;

        const hasSoloTracks = Array.from(tracks.values()).some(t => t.solo);

        console.log(`▶️ Play — tracks: ${tracks.size}, time: ${currentTime.toFixed(2)}s`);

        tracks.forEach((track, id) => {
            const shouldPlay = hasSoloTracks ? track.solo : !track.muted;
            track.audio.volume = shouldPlay ? track.volume : 0;
            track.audio.currentTime = currentTime;

            if (shouldPlay) {
                track.audio.play().catch(e => {
                    console.error(`Failed to play track ${id}:`, e);
                });
            }
        });

        setIsPlaying(true);

        // Animation loop to sync time display with audio
        const updateTime = () => {
            // Find the first audible track to sync from
            let refTime = currentTime;
            for (const [, track] of tracksRef.current) {
                if (!track.audio.paused) {
                    refTime = track.audio.currentTime;
                    break;
                }
            }

            setCurrentTime(refTime);

            if (refTime < duration) {
                animationRef.current = requestAnimationFrame(updateTime);
            } else {
                stop();
            }
        };
        animationRef.current = requestAnimationFrame(updateTime);
    }, [currentTime, duration]);

    // Stop all tracks
    const stop = useCallback(() => {
        if (animationRef.current) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
        }

        tracksRef.current.forEach((track) => {
            track.audio.pause();
        });

        setIsPlaying(false);
    }, []);

    // Pause playback
    const pause = useCallback(() => {
        stop();
    }, [stop]);

    // Seek to time
    const seek = useCallback((time) => {
        const clampedTime = Math.max(0, Math.min(time, duration));
        const wasPlaying = isPlaying;

        if (wasPlaying) {
            stop();
        }

        // Set all audio elements to the new time
        tracksRef.current.forEach((track) => {
            track.audio.currentTime = clampedTime;
        });

        setCurrentTime(clampedTime);

        if (wasPlaying) {
            setTimeout(() => play(), 30);
        }
    }, [isPlaying, stop, duration, play]);

    // Update track volume
    const setTrackVolume = useCallback((trackId, volume) => {
        const track = tracksRef.current.get(trackId);
        if (track) {
            track.volume = volume;
            if (!track.muted) {
                track.audio.volume = volume;
            }
        }
    }, []);

    // Update track pan (limited — HTML Audio doesn't support pan natively,
    // but we store the value for UI display)
    const setTrackPan = useCallback((trackId, pan) => {
        const track = tracksRef.current.get(trackId);
        if (track) {
            track.pan = pan;
        }
    }, []);

    // Update track fade
    const setTrackFade = useCallback((trackId, fadeType, value) => {
        const track = tracksRef.current.get(trackId);
        if (track) {
            track[fadeType] = value;
        }
    }, []);

    // Toggle mute
    const toggleMute = useCallback((trackId) => {
        const track = tracksRef.current.get(trackId);
        if (track) {
            track.muted = !track.muted;
            track.audio.volume = track.muted ? 0 : track.volume;
            return track.muted;
        }
        return false;
    }, []);

    // Toggle solo
    const toggleSolo = useCallback((trackId) => {
        const track = tracksRef.current.get(trackId);
        if (track) {
            track.solo = !track.solo;

            const hasSoloTracks = Array.from(tracksRef.current.values()).some(t => t.solo);

            tracksRef.current.forEach((t) => {
                const shouldPlay = hasSoloTracks ? t.solo : !t.muted;
                t.audio.volume = shouldPlay ? t.volume : 0;
            });

            return track.solo;
        }
        return false;
    }, []);

    // Remove track
    const removeTrack = useCallback((trackId) => {
        const track = tracksRef.current.get(trackId);
        if (track) {
            track.audio.pause();
            track.audio.src = '';
            URL.revokeObjectURL(track.objectUrl);
        }
        tracksRef.current.delete(trackId);
        setWaveformData(prev => {
            const next = { ...prev };
            delete next[trackId];
            return next;
        });
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
            tracksRef.current.forEach((track) => {
                track.audio.pause();
                track.audio.src = '';
                URL.revokeObjectURL(track.objectUrl);
            });
            if (audioContextRef.current) {
                audioContextRef.current.close();
            }
        };
    }, []);

    return {
        isPlaying,
        currentTime,
        duration,
        waveformData,
        play,
        pause,
        stop,
        seek,
        loadTrack,
        removeTrack,
        setTrackVolume,
        setTrackPan,
        setTrackFade,
        toggleMute,
        toggleSolo
    };
}
