import useDawStore from '../store/dawStore';

const DRUM_LABELS = ['Kick', 'Snare', 'Hi-Hat', 'Perc'];

/**
 * DrumGrid — 16-step drum sequencer UI.
 */
export default function DrumGrid({ trackId }) {
  const { getTrackById, toggleDrumStep, setDrumStepVelocity } = useDawStore();
  const track = getTrackById(trackId);

  if (!track || track.type !== 'drum' || !track.drumPattern) {
    return (
      <div className="flex items-center justify-center h-full text-white/20 text-xs">
        Select a drum track
      </div>
    );
  }

  const { drumPattern, drumSamples, color } = track;

  const handleStepClick = (row, step) => {
    toggleDrumStep(trackId, row, step);
  };

  const handleContextMenu = (e, row, step) => {
    e.preventDefault();
    // Cycle velocity: null → 127 → 100 → 70 → 40 → null
    const current = drumPattern[row][step];
    if (current === null) {
      setDrumStepVelocity(trackId, row, step, 127);
    } else if (current > 100) {
      setDrumStepVelocity(trackId, row, step, 100);
    } else if (current > 70) {
      setDrumStepVelocity(trackId, row, step, 70);
    } else if (current > 40) {
      setDrumStepVelocity(trackId, row, step, 40);
    } else {
      setDrumStepVelocity(trackId, row, step, null);
    }
  };

  return (
    <div className="p-3">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[10px] text-white/40 uppercase tracking-wider font-medium">🥁 Drum Sequencer</span>
        <span className="text-[9px] text-white/20 font-mono">16 steps</span>
      </div>

      <div className="space-y-1">
        {drumPattern.map((row, rowIndex) => (
          <div key={rowIndex} className="flex items-center gap-1">
            {/* Label */}
            <div className="w-14 text-[10px] text-white/40 text-right pr-2 font-medium flex-shrink-0">
              {DRUM_LABELS[rowIndex] || drumSamples?.[rowIndex] || `Row ${rowIndex + 1}`}
            </div>

            {/* Steps */}
            <div className="flex gap-0.5">
              {row.map((velocity, stepIndex) => {
                const isActive = velocity !== null && velocity > 0;
                const isBeatStart = stepIndex % 4 === 0;
                const velNorm = isActive ? velocity / 127 : 0;

                return (
                  <button
                    key={stepIndex}
                    onClick={() => handleStepClick(rowIndex, stepIndex)}
                    onContextMenu={(e) => handleContextMenu(e, rowIndex, stepIndex)}
                    className={`w-6 h-6 rounded-sm transition-all flex items-center justify-center
                               ${isBeatStart ? 'ml-1' : ''}
                               ${isActive
                                 ? 'shadow-sm'
                                 : 'bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08]'
                               }`}
                    style={isActive ? {
                      background: color,
                      opacity: 0.3 + velNorm * 0.7,
                      boxShadow: `0 0 6px ${color}40`,
                    } : undefined}
                    title={isActive ? `Velocity: ${velocity}` : 'Off (right-click to set velocity)'}
                  >
                    {isActive && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white/80" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-3 text-[8px] text-white/15">
        <span>Left click: toggle step</span>
        <span>Right click: cycle velocity</span>
      </div>
    </div>
  );
}
