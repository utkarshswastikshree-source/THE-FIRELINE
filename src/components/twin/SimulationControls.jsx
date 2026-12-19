import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';

const SPEED_OPTIONS = [0.5, 1, 2, 4];

/**
 * Simulation playback controls (Start, Pause, Reset, Single-Step, Scrubber).
 */
export function SimulationControls({
  simState,
  isPlaying,
  playbackSpeed,
  onStart,
  onPause,
  onStep,
  onReset,
  onSpeedChange,
  onJumpToStep,
}) {
  const stepIndex = simState?.stepIndex ?? 0;
  const totalSteps = simState?.totalSteps ?? 1;
  const maxStep = Math.max(0, totalSteps - 1);
  const simMinutes = simState?.simTimeMinutes ?? 0;
  const isComplete = totalSteps !== null && stepIndex >= maxStep;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-800/90 bg-[#111827] px-3.5 py-2.5">
      {/* Transport buttons */}
      <div className="flex items-center gap-1.5">
        {isPlaying ? (
          <button
            type="button"
            onClick={onPause}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/20 border border-amber-600/70 text-amber-200 hover:bg-amber-500/30 text-xs font-semibold transition-colors"
          >
            <Pause className="w-3.5 h-3.5" />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-600 border border-orange-500 text-white hover:bg-orange-500 text-xs font-semibold transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            {isComplete ? 'Replay' : 'Start'}
          </button>
        )}

        <button
          type="button"
          onClick={onStep}
          disabled={isPlaying || isComplete}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0a0f18] border border-slate-700 text-slate-200 hover:border-slate-500 disabled:opacity-40 text-xs font-medium transition-colors"
          title="Advance 1 discrete simulation step"
        >
          <StepForward className="w-3.5 h-3.5" />
          Step
        </button>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0a0f18] border border-slate-700 text-slate-300 hover:text-slate-100 hover:border-slate-500 text-xs font-medium transition-colors"
          title="Reset simulation to step 0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Timeline scrubber */}
      <div className="flex-1 min-w-[180px] flex items-center gap-3 px-1">
        <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
          Step {stepIndex}/{maxStep}
        </span>
        <input
          type="range"
          min={0}
          max={maxStep}
          value={stepIndex}
          onChange={(e) => onJumpToStep(Number(e.target.value))}
          className="flex-1 accent-orange-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          aria-label="Simulation timeline step"
        />
        <span className="text-[11px] font-mono text-slate-200 tabular-nums shrink-0">
          T+{simMinutes}m
        </span>
      </div>

      {/* Speed selector */}
      <div className="flex items-center gap-1 border border-slate-800 rounded-md p-0.5 bg-[#0a0f18]">
        {SPEED_OPTIONS.map((spd) => (
          <button
            key={spd}
            type="button"
            onClick={() => onSpeedChange(spd)}
            className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
              playbackSpeed === spd
                ? 'bg-slate-700 text-slate-100 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {spd}×
          </button>
        ))}
      </div>
    </div>
  );
}
