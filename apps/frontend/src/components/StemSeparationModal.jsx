import { useState, useEffect } from 'react';

const STAGES = [
    { progress: 5, label: '📤  Uploading audio file...' },
    { progress: 15, label: '🎼  Analyzing audio properties...' },
    { progress: 25, label: '🤖  Loading Demucs AI model...' },
    { progress: 35, label: '🎤  Separating vocals...' },
    { progress: 50, label: '🥁  Extracting drums...' },
    { progress: 65, label: '🎸  Isolating bass...' },
    { progress: 80, label: '🎵  Processing other instruments...' },
    { progress: 90, label: '✨  Finalizing stems...' },
    { progress: 95, label: '⚡  Preparing playback...' },
];

export default function StemSeparationModal({ isOpen, trackName, onCancel }) {
    const [stageIndex, setStageIndex] = useState(0);

    useEffect(() => {
        if (!isOpen) {
            setStageIndex(0);
            return;
        }

        const interval = setInterval(() => {
            setStageIndex(prev => Math.min(prev + 1, STAGES.length - 1));
        }, 3000);

        return () => clearInterval(interval);
    }, [isOpen]);

    if (!isOpen) return null;

    const currentStage = STAGES[stageIndex];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backdropFilter: 'blur(8px)' }}>
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/70" />

            {/* Modal */}
            <div className="relative w-full max-w-md mx-4 rounded-2xl border border-white/[0.08] overflow-hidden shadow-2xl"
                style={{ background: 'linear-gradient(135deg, rgba(15,15,30,0.98), rgba(25,20,45,0.98))' }}>

                {/* Header glow */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-px bg-gradient-to-r from-transparent via-violet-500/60 to-transparent" />

                <div className="p-8">
                    {/* Icon */}
                    <div className="flex justify-center mb-6">
                        <div className="relative">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600/30 to-fuchsia-600/30 border border-violet-500/20 flex items-center justify-center">
                                <span className="text-3xl">🎶</span>
                            </div>
                            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-violet-500 animate-pulse" />
                        </div>
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-bold text-center text-white mb-1">
                        AI Stem Separation
                    </h3>
                    <p className="text-sm text-center text-white/40 mb-6 truncate px-4">
                        Processing: {trackName}
                    </p>

                    {/* Progress bar */}
                    <div className="relative h-2 rounded-full bg-white/[0.06] overflow-hidden mb-4">
                        <div
                            className="absolute inset-y-0 left-0 rounded-full transition-all duration-700 ease-out"
                            style={{
                                width: `${currentStage.progress}%`,
                                background: 'linear-gradient(90deg, #8B5CF6, #C026D3, #3B82F6)',
                            }}
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-pulse" />
                        </div>
                    </div>

                    {/* Stage info */}
                    <div className="text-center space-y-1.5">
                        <p className="text-sm font-medium text-white/80">{currentStage.label}</p>
                        <p className="text-xs text-white/30 font-mono">{currentStage.progress}% complete</p>
                    </div>

                    {/* Stem visualization */}
                    <div className="grid grid-cols-4 gap-2 mt-6">
                        {['Vocals', 'Drums', 'Bass', 'Other'].map((stem, i) => {
                            const isActive = stageIndex >= 3 + i;
                            const isDone = stageIndex > 3 + i;
                            return (
                                <div
                                    key={stem}
                                    className={`py-2 rounded-lg text-center text-[10px] font-medium border transition-all duration-500 ${isDone
                                            ? 'bg-green-500/10 border-green-500/30 text-green-400'
                                            : isActive
                                                ? 'bg-violet-500/10 border-violet-500/30 text-violet-400 animate-pulse'
                                                : 'bg-white/[0.02] border-white/[0.05] text-white/20'
                                        }`}
                                >
                                    {isDone ? '✅' : isActive ? '⏳' : '○'} {stem}
                                </div>
                            );
                        })}
                    </div>

                    {/* Cancel button */}
                    <div className="text-center mt-6">
                        <button
                            onClick={onCancel}
                            className="px-6 py-2 rounded-full text-xs font-medium text-white/40 hover:text-white/70 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition-all"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
