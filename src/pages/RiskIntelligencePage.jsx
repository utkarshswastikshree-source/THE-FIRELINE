import { AlertTriangle, Compass, RefreshCw, ShieldAlert, TrendingUp } from 'lucide-react';
import { RISK_CATEGORY_META } from '../constants/grid';
import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';

const SIGNAL_VARIANT = {
  critical: 'fire',
  warning: 'warning',
  info: 'info',
};

export function RiskIntelligencePage({ onNavigate }) {
  const {
    prediction,
    requestPrediction,
    actionLoading,
    statistics,
    simState,
  } = useFireline();

  const refreshing = Boolean(actionLoading.predict);
  const unavailable = prediction?.dataSource === 'unavailable';
  const isDemo = !prediction || prediction.dataSource === 'demo';
  const backendSectors = prediction?.sector_summaries || [];
  const backendDrivers = prediction?.environmental_drivers || [];
  const backendPredictions = prediction?.predicted_cells || prediction?.predictions || [];
  const sectorRiskScore = prediction?.sector_risk_score ??
    (backendSectors.length
      ? backendSectors.reduce((sum, sector) => sum + Number(sector.average_risk || 0), 0) / backendSectors.length
      : undefined);
  const riskCategory = prediction?.risk_category ??
    (sectorRiskScore === undefined ? undefined
      : sectorRiskScore >= 0.8 ? 'critical'
        : sectorRiskScore >= 0.6 ? 'high'
          : sectorRiskScore >= 0.35 ? 'medium' : 'low');
  const drivers = prediction?.drivers || backendDrivers;
  const breakdown = prediction?.sector_breakdown || [];
  const signals = prediction?.adaptation_signals || [];
  const highRiskCells = backendPredictions.filter(
    (cell) => cell.risk_category === 'high' || cell.risk_category === 'critical'
  ).length;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {unavailable ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-red-800/70 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
          <div>
            <span className="font-semibold uppercase tracking-[0.06em] mr-2">
              Backend Prediction Unavailable
            </span>
            <span className="text-red-100/80">
              {prediction.reason || 'POST /api/v1/predictions did not return data.'} No fabricated AI prediction is shown.
            </span>
          </div>
          <button
            type="button"
            onClick={() => requestPrediction(2)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-red-700 bg-red-950 text-red-200 hover:bg-red-900/60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      ) : isDemo ? (
        <DemoBanner message="Demo Risk Intelligence — cell-wise risk scores, sector summaries, and downwind cones dynamically reassess on every Wind Shift event. Connect POST /api/v1/predictions for live AI output." />
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Sector Risk Score"
          value={sectorRiskScore !== undefined ? Number(sectorRiskScore).toFixed(2) : '—'}
          unit="/ 1.0"
          meta={`Category: ${(riskCategory || 'pending').toUpperCase()}`}
          icon={AlertTriangle}
          tone="fire"
        />
        <MetricCard
          label="High-Risk Cells"
          value={prediction?.dataSource === 'backend' ? highRiskCells : statistics.high_risk_cells}
          unit={`(${prediction?.dataSource === 'backend' ? highRiskCells : statistics.high_risk_area_ha} ha)`}
          meta={`From shared simulation step ${simState?.current_step ?? 0}`}
          icon={ShieldAlert}
          tone="orange"
        />
        <MetricCard
          label="Forecast Horizon"
          value={prediction?.horizon_label || '—'}
          meta={
            prediction?.dataSource === 'backend'
              ? 'Live POST /api/v1/predictions'
              : unavailable
                ? 'Endpoint pending'
                : 'Demo fixture horizon'
          }
          icon={Compass}
          tone="warning"
        />
        <MetricCard
          label="Adaptation Signals"
          value={signals.length}
          meta="Tactical alerts from prediction feed"
          icon={TrendingUp}
          tone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 space-y-4">
          <Panel
            title="Environmental Risk Drivers"
            subtitle="Weighted indicators (0–1 scale)"
            action={
              <button
                type="button"
                onClick={() => requestPrediction(2)}
                disabled={refreshing}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-orange-300 hover:text-orange-200 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            }
          >
            {drivers.length === 0 ? (
              <p className="text-xs text-slate-400">
                No backend risk driver breakdown available yet.
              </p>
            ) : (
              <div className="space-y-3">
                {drivers.map((driver) => {
                  const backendDriver = prediction?.dataSource === 'backend';
                  const rawValue = backendDriver ? driver.current_value : driver.value;
                  const score = backendDriver
                    ? (driver.factor === 'wind_direction' ? null
                      : driver.factor === 'temperature' ? Math.max(0, Math.min(1, Number(rawValue) / 50))
                        : driver.factor === 'wind_speed' ? Math.max(0, Math.min(1, Number(rawValue) / 30))
                          : driver.factor === 'humidity' ? 1 - Math.max(0, Math.min(1, Number(rawValue) / 100))
                            : driver.factor === 'precipitation' ? Math.max(0, Math.min(1, Number(rawValue) / 20))
                              : Math.max(0, Math.min(1, Number(rawValue)))
                    )
                    : (driver.score > 1 ? driver.score / 100 : driver.score);
                  const pct = score === null ? 0 : Math.round(score * 100);
                  const label = backendDriver
                    ? driver.factor.replaceAll('_', ' ')
                    : driver.label;
                  const trend = backendDriver ? driver.impact.replaceAll('_', ' ') : driver.trend;
                  return (
                    <div key={driver.factor || driver.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 font-medium capitalize">{label}</span>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-slate-300 tabular-nums">
                            {rawValue} {backendDriver ? driver.unit : ''}{score === null ? '' : ` (${score.toFixed(2)})`}
                          </span>
                          <StatusBadge
                            label={trend}
                            variant={backendDriver
                              ? driver.impact === 'increases_risk' ? 'fire'
                                : driver.impact === 'decreases_risk' ? 'warning' : 'neutral'
                              : driver.trend === 'rising' ? 'fire'
                                : driver.trend === 'falling' ? 'warning' : 'neutral'}
                          />
                        </div>
                      </div>
                      {score !== null && (
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              score >= 0.8 ? 'bg-red-500'
                                : score >= 0.6 ? 'bg-orange-500' : 'bg-amber-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel title="Adaptation Signals" subtitle="Review queue from prediction service">
            {signals.length === 0 ? (
              <p className="text-xs text-slate-400">No signals reported.</p>
            ) : (
              <div className="space-y-2.5">
                {signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{sig.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono text-slate-500">
                          {sig.time_label || sig.timeLabel}
                        </span>
                        <StatusBadge
                          label={sig.severity}
                          variant={SIGNAL_VARIANT[sig.severity] || 'neutral'}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{sig.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="xl:col-span-7">
          <Panel
            title="Sector Risk Breakdown"
            subtitle="Contract v1 risk categories: low · medium · high · critical"
            action={
              <button
                type="button"
                onClick={() => onNavigate('digital-twin')}
                className="text-[11px] font-semibold text-orange-300 hover:text-orange-200"
              >
                Open Heatmap →
              </button>
            }
          >
            {prediction?.dataSource === 'backend' && backendSectors.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-[0.06em] text-slate-400">
                      <th className="py-2.5 px-3 text-left">Sector</th>
                      <th className="py-2.5 px-3 text-right">Average Risk</th>
                      <th className="py-2.5 px-3 text-right">Maximum Risk</th>
                      <th className="py-2.5 px-3 text-right">High-Risk Cells</th>
                      <th className="py-2.5 px-3 text-right">Critical Cells</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {backendSectors.map((row) => {
                      const score = Number(row.average_risk || 0);
                      const cat = score >= 0.8 ? 'critical' : score >= 0.6 ? 'high' : score >= 0.35 ? 'medium' : 'low';
                      const meta = RISK_CATEGORY_META[cat] || RISK_CATEGORY_META.low;
                      return (
                        <tr key={row.sector_id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-200">{row.sector_id}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-200">{score.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300">{Number(row.maximum_risk || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300">{row.high_risk_cells}</td>
                          <td className="py-2.5 px-3 text-right"><StatusBadge label={String(row.critical_cells)} variant={row.critical_cells > 0 ? 'fire' : 'neutral'} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : breakdown.length === 0 ? (
              <p className="text-xs text-slate-400">
                Awaiting sector risk matrix from POST /api/v1/predictions.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-[0.06em] text-slate-400">
                      <th className="py-2.5 px-3 text-left">Sector</th>
                      <th className="py-2.5 px-3 text-left">Region</th>
                      <th className="py-2.5 px-3 text-left">Primary Fuel</th>
                      <th className="py-2.5 px-3 text-right">Area</th>
                      <th className="py-2.5 px-3 text-right">Risk (0–1)</th>
                      <th className="py-2.5 px-3 text-right">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {breakdown.map((row) => {
                      const cat = row.risk_category || row.status || 'low';
                      const meta = RISK_CATEGORY_META[cat] || RISK_CATEGORY_META.low;
                      const score = row.risk_score ?? 0;
                      return (
                        <tr key={row.sector} className="hover:bg-slate-800/30">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-200">{row.sector}</td>
                          <td className="py-2.5 px-3 text-slate-200">{row.name}</td>
                          <td className="py-2.5 px-3 text-slate-400">{row.primary_fuel}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">{row.area_ha} ha</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-100 tabular-nums">{Number(score).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right"><StatusBadge label={meta.label} variant={meta.variant} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
