import { ArrowUpRight } from 'lucide-react';
import { Panel } from '../common/Panel';
import { TwinCanvas } from '../twin/TwinCanvas';
import { TIMESTEP_MINUTES } from '../../constants/grid';

export function TwinMiniPreview({ simState, agents = [], onOpenDigitalTwin }) {
  const step = simState?.current_step ?? 0;
  const elapsed = simState?.elapsed_minutes ?? step * TIMESTEP_MINUTES;

  return (
    <Panel
      title="Sector Grid Snapshot"
      subtitle={`64×64 · 100m/cell · Step ${step} (T+${elapsed}m)`}
      action={
        <button
          type="button"
          onClick={onOpenDigitalTwin}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-orange-700/70 bg-orange-950/50 text-orange-200 hover:bg-orange-900/50 text-[11px] font-semibold transition-colors"
        >
          Open Twin
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      }
    >
      <div className="max-w-[360px] mx-auto">
        <TwinCanvas
          cells={simState?.cells}
          agents={agents}
          fireFronts={simState?.fire_fronts || simState?.active_zones || []}
          showPrediction
          showUnits
          isMini
        />
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[10px] text-slate-400 font-mono">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#dc2626]" /> Burning
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-500/60 border border-orange-400" /> Predicted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#332826] border border-stone-600" /> Burned
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#d4af37]" /> Firebreak
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#1c4668]" /> Water
        </span>
      </div>
    </Panel>
  );
}
