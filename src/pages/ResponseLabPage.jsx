import { useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';
import { FleetSummaryCard } from '../components/command/FleetSummaryCard';
import { ScenarioCard } from '../components/scenarios/ScenarioCard';
import { ScenarioComparisonChart } from '../components/scenarios/ScenarioComparisonChart';
import { ScenarioDiffTable } from '../components/scenarios/ScenarioDiffTable';

export function ResponseLabPage() {
  const {
    agents,
    agentsSource,
    scenarios,
    scenariosSource,
    scenariosPending,
    allocateAgents,
    refreshScenarios,
    actionLoading,
    allocationNotice,
    clearAllocationNotice,
    selectedCell,
  } = useFireline();

  const [selectedIds, setSelectedIds] = useState(['baseline', 'manual', 'optimised']);
  const [strategy, setStrategy] = useState('optimised');
  const [selectedAgentId, setSelectedAgentId] = useState('');

  const toggleScenario = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const activeScenarios = scenarios.filter((s) => selectedIds.includes(s.id));

  const handleAllocate = async () => {
    await allocateAgents({
      agentId: selectedAgentId || null,
      target: selectedCell || null,
      strategy,
    });
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {scenariosSource === 'demo' && (
        <DemoBanner
          message={
            scenariosPending
              ? 'POST /api/v1/scenarios/compare is not yet implemented on backend — showing static Demo Mode counterfactual fixtures.'
              : 'Counterfactual Demo Fixtures — compare baseline, manual, and optimised illustrative strategies.'
          }
        />
      )}

      {/* Agent Allocation Bar */}
      <Panel
        title="Firefighting Unit Allocation"
        subtitle="POST /api/v1/agents/allocate — wired to shared simulation state"
        action={
          <div className="flex items-center gap-2">
            <StatusBadge
              label={agentsSource === 'backend' ? 'Agents Live' : 'Agents Demo'}
              variant={agentsSource === 'backend' ? 'safe' : 'warning'}
            />
            <button
              type="button"
              onClick={() => refreshScenarios(selectedIds)}
              disabled={Boolean(actionLoading.scenarios)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 bg-[#0a0f18] text-slate-200 hover:border-slate-500 text-[11px] font-mono disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${actionLoading.scenarios ? 'animate-spin' : ''}`}
              />
              Re-compare
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Unit (optional)</span>
            <select
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="rounded border border-slate-700 bg-[#0a0f18] px-2.5 py-1.5 text-xs font-mono text-slate-200"
            >
              <option value="">All units (auto)</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.callsign || a.id} · (R{a.position?.row ?? 0}, C{a.position?.col ?? 0})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Allocation Strategy</span>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="rounded border border-slate-700 bg-[#0a0f18] px-2.5 py-1.5 text-xs font-mono text-slate-200"
            >
              <option value="baseline">Baseline</option>
              <option value="manual">Manual</option>
              <option value="optimised">Optimised</option>
            </select>
          </label>

          <div className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Target Cell</span>
            <div className="rounded border border-slate-800 bg-[#0a0f18] px-2.5 py-1.5 text-xs font-mono text-slate-200">
              {selectedCell ? `R${selectedCell.row} · C${selectedCell.col}` : 'None selected'}
            </div>
          </div>

          <button
            type="button"
            onClick={handleAllocate}
            disabled={Boolean(actionLoading.allocate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-orange-600 border border-orange-500 text-white hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            {actionLoading.allocate ? 'Allocating…' : 'Dispatch Allocation'}
          </button>
        </div>

        {allocationNotice && (
          <div
            className={`mt-3 flex items-center justify-between gap-2 rounded border px-3 py-2 text-xs ${
              allocationNotice.tone === 'safe'
                ? 'border-emerald-800/70 bg-emerald-950/40 text-emerald-200'
                : allocationNotice.tone === 'fire'
                  ? 'border-red-800/70 bg-red-950/40 text-red-200'
                  : 'border-amber-800/70 bg-amber-950/40 text-amber-200'
            }`}
          >
            <span>{allocationNotice.message}</span>
            <button
              type="button"
              onClick={clearAllocationNotice}
              className="text-[10px] uppercase font-mono underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </Panel>

      {/* Actual fleet positions */}
      <FleetSummaryCard
        agents={agents}
        sourceLabel={agentsSource === 'backend' ? 'Backend' : 'Demo'}
        onSelectAgent={(unit) => setSelectedAgentId(unit.id)}
      />

      {/* Strategy cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {scenarios.map((scenario) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            isSelected={selectedIds.includes(scenario.id)}
            onToggle={toggleScenario}
          />
        ))}
      </div>

      <ScenarioComparisonChart scenarios={activeScenarios} />
      <ScenarioDiffTable scenarios={activeScenarios} />
    </div>
  );
}
