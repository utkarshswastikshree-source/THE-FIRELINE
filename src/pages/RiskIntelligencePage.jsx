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
  const sectorRiskScore = prediction?.sector_risk_score;
  const riskCategory = prediction?.risk_category;
  const drivers = prediction?.drivers || [];
  const breakdown = prediction?.sector_breakdown || [];
  const signals = prediction?.adaptation_signals || [];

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
          value={statistics.high_risk_cells}
          unit={`(${statistics.high_risk_area_ha} ha)`}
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
                  const score = driver.score > 1 ? driver.score / 100 : driver.score;
                  const pct = Math.round(score * 100);
                  return (
                    <div key={driver.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-200 font-medium">{driver.label}</span>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-slate-300 tabular-nums">
                            {driver.value} ({score.toFixed(2)})
                          </span>
                          <StatusBadge
                            label={driver.trend}
                            variant={
                              driver.trend === 'rising'
                                ? 'fire'
                                : driver.trend === 'falling'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          />
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            score >= 0.8
                              ? 'bg-red-500'
                              : score >= 0.6
                                ? 'bg-orange-500'
                                : 'bg-amber-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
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
            {breakdown.length === 0 ? (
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
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-200">
                            {row.sector}
                          </td>
                          <td className="py-2.5 px-3 text-slate-200">{row.name}</td>
                          <td className="py-2.5 px-3 text-slate-400">{row.primary_fuel}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                            {row.area_ha} ha
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-100 tabular-nums">
                            {Number(score).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <StatusBadge label={meta.label} variant={meta.variant} />
                          </td>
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
