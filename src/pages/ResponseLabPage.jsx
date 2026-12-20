import { useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';
import { FleetSummaryCard } from '../components/command/FleetSummaryCard';
import { ActiveZonesList } from '../components/command/ActiveZonesList';
import { ScenarioCard } from '../components/scenarios/ScenarioCard';
import { ScenarioComparisonChart } from '../components/scenarios/ScenarioComparisonChart';
import { ScenarioDiffTable } from '../components/scenarios/ScenarioDiffTable';

export function ResponseLabPage() {
  const {
    simState,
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

  const originalStrategy = simState?.original_strategy;
  const adaptedStrategy = simState?.adapted_strategy;
  const reallocation = simState?.reallocation_summary;
  const fireFronts = simState?.fire_fronts || simState?.active_zones || [];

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
        <DemoBanner message="DEMO DATA — illustrative scenario fixtures; not live simulation results." />
      )}
      {scenariosSource === 'backend-unavailable' && (
        <DemoBanner message="LIVE COMPARISON UNAVAILABLE — generate or refresh a current prediction before comparing strategies. No demo results are substituted." />
      )}
      {scenariosSource === 'backend' && (
        <div className="rounded border border-emerald-900/70 bg-emerald-950/20 px-3 py-2 text-[11px] text-emerald-200">
          LIVE COUNTERFACTUAL COMPARISON — dispatch strategies are evaluated on independent copies of the same grid/weather snapshot using a simplified, uncalibrated suppression model. Treat fire outcomes as planning estimates, not operational forecasts.
        </div>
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

      {/* Dynamic Strategy Adaptation: Original vs Adapted */}
      {originalStrategy && (
        <Panel
          title="Dynamic Strategy Optimisation — Original vs Adapted"
          subtitle="Live decision shift after Wind Shift disruptions (Demo Mode)"
          action={
            <StatusBadge
              label={adaptedStrategy ? `${adaptedStrategy.disruptions_count} Event(s) Adapted` : 'Baseline Active'}
              variant={adaptedStrategy ? 'orange' : 'safe'}
            />
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[originalStrategy, adaptedStrategy].map((strat, idx) => {
              if (!strat) {
                return (
                  <div
                    key="adapted-empty"
                    className="rounded-md border border-dashed border-slate-700 bg-[#0a0f18] p-4 flex flex-col items-center justify-center text-center text-xs text-slate-400"
                  >
                    <p className="font-semibold text-slate-200">No Adaptation Triggered Yet</p>
                    <p className="mt-1 text-[11px] max-w-xs">
                      Trigger a wind reversal, surge, unit failure, secondary fire, or resource limit in Digital Twin or Command Centre to compare the adapted strategy.
                    </p>
                  </div>
                );
              }
              const isAdapted = idx === 1;
              return (
                <div
                  key={strat.label}
                  className={`rounded-md border p-4 space-y-3 bg-[#0a0f18] ${
                    isAdapted ? 'border-orange-700/70' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">{strat.label}</h3>
                    <StatusBadge
                      label={isAdapted ? `Replan ${strat.replanning_time_ms} ms` : 'Pre-Disruption'}
                      variant={isAdapted ? 'warning' : 'neutral'}
                    />
                  </div>
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                    <div className="p-2 rounded border border-slate-800/80 bg-[#111827]">
                      <dt className="text-[9px] uppercase text-slate-500">Burned</dt>
                      <dd className="text-slate-100 font-semibold mt-0.5 tabular-nums">{strat.burned_area_ha} ha</dd>
                    </div>
                    <div className="p-2 rounded border border-slate-800/80 bg-[#111827]">
                      <dt className="text-[9px] uppercase text-slate-500">Coverage</dt>
                      <dd className="text-sky-300 font-semibold mt-0.5 tabular-nums">
                        {strat.covered_fronts}/{strat.active_fronts}
                      </dd>
                    </div>
                    <div className="p-2 rounded border border-slate-800/80 bg-[#111827]">
                      <dt className="text-[9px] uppercase text-slate-500">Containment</dt>
                      <dd className="text-emerald-300 font-semibold mt-0.5 tabular-nums">
                        {strat.containment_effectiveness_pct}%
                      </dd>
                    </div>
                    <div className="p-2 rounded border border-slate-800/80 bg-[#111827]">
                      <dt className="text-[9px] uppercase text-slate-500">Resilience</dt>
                      <dd className="text-amber-300 font-semibold mt-0.5 tabular-nums">
                        {strat.resilience_score}/100
                      </dd>
                    </div>
                  </dl>
                  <ul className="space-y-1 text-[11px] text-slate-300">
                    {(strat.decisions || []).map((d, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className={isAdapted ? 'text-orange-400' : 'text-slate-500'}>•</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          {reallocation && (
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums">
              <span>Reassigned: <strong className="text-slate-200">{reallocation.reassigned_count}</strong></span>
              <span>Healthy/Failed: <strong className="text-emerald-300">{reallocation.healthy_units}</strong> / <strong className="text-red-400">{reallocation.failed_units}</strong></span>
              <span>Front Coverage: <strong className="text-sky-300">{reallocation.front_coverage_ratio}</strong></span>
              <span>Total Transit: <strong className="text-slate-200">{reallocation.total_travel_km} km</strong></span>
              <span>Max ETA: <strong className="text-amber-300">{reallocation.max_eta_min} min</strong></span>
            </div>
          )}
        </Panel>
      )}

      {/* Actual fleet positions & multi-fire fronts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <FleetSummaryCard
          agents={agents}
          sourceLabel={agentsSource === 'backend' ? 'Backend' : 'Demo'}
          onSelectAgent={(unit) => setSelectedAgentId(unit.id)}
        />
        <ActiveZonesList zones={fireFronts} />
      </div>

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
