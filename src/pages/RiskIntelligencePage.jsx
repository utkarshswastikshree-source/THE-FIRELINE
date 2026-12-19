import { useEffect, useState } from 'react';
import { AlertTriangle, Compass, ShieldAlert, TrendingUp } from 'lucide-react';
import { resourceService } from '../services/resourceService';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';

const RISK_VARIANT = {
  critical: 'fire',
  high: 'orange',
  moderate: 'warning',
  low: 'safe',
};

const SIGNAL_VARIANT = {
  critical: 'fire',
  warning: 'warning',
  info: 'info',
};

/**
 * View 3: Risk Intelligence (Integration shell for Member 2 & Member 4).
 */
export function RiskIntelligencePage({ isDemoMode, onNavigate }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    resourceService.getRiskIntelligence({ useDemo: isDemoMode }).then((res) => {
      if (active) setData(res);
    });
    return () => {
      active = false;
    };
  }, [isDemoMode]);

  if (!data) {
    return <div className="text-xs font-mono text-slate-400 p-4">Loading risk intelligence…</div>;
  }

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {data.dataSource === 'demo' && (
        <DemoBanner message="Demo risk intelligence — integration interface ready for Member 2 (adaptation UI) and Member 4 (risk engine via /api/v1/analytics/risk)." />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Sector Risk Index"
          value={data.sectorCompositeIndex}
          unit="/100"
          meta={`Rating: ${data.rating.toUpperCase()}`}
          icon={AlertTriangle}
          tone="fire"
        />
        <MetricCard
          label="Critical Sectors"
          value={data.sectorBreakdown.filter((s) => s.status === 'critical').length}
          unit={`/ ${data.sectorBreakdown.length}`}
          meta="Monitored 1.6 km tactical quadrants"
          icon={ShieldAlert}
          tone="orange"
        />
        <MetricCard
          label="Top Driver"
          value={data.drivers[0]?.value}
          meta={data.drivers[0]?.label}
          icon={Compass}
          tone="warning"
        />
        <MetricCard
          label="Adaptation Signals"
          value={data.adaptationSignals.length}
          meta="Pending tactical review events"
          icon={TrendingUp}
          tone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 space-y-4">
          <Panel title="Environmental Risk Drivers" subtitle="Weighted indicators feeding sector risk score">
            <div className="space-y-3">
              {data.drivers.map((driver) => (
                <div key={driver.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">{driver.label}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-slate-300 tabular-nums">{driver.value}</span>
                      <StatusBadge label={driver.trend} variant={driver.trend === 'rising' ? 'fire' : driver.trend === 'falling' ? 'warning' : 'neutral'} />
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        driver.score >= 80 ? 'bg-red-500' : driver.score >= 65 ? 'bg-orange-500' : 'bg-amber-400'
                      }`}
                      style={{ width: `${driver.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Adaptation Signals" subtitle="Integration hook for Member 4 autonomous alerts">
            <div className="space-y-2.5">
              {data.adaptationSignals.map((sig) => (
                <div key={sig.id} className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">{sig.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono text-slate-500">{sig.timeLabel}</span>
                      <StatusBadge label={sig.severity} variant={SIGNAL_VARIANT[sig.severity] || 'neutral'} />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{sig.detail}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-7">
          <Panel
            title="Sector Risk Breakdown"
            subtitle="16×16 cell tactical quadrants mapped over the 64×64 grid"
            action={
              <button
                type="button"
                onClick={() => onNavigate('digital-twin')}
                className="text-[11px] font-semibold text-orange-300 hover:text-orange-200"
              >
                Inspect on Grid →
              </button>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-[0.06em] text-slate-400">
                    <th className="py-2.5 px-3 text-left">Sector</th>
                    <th className="py-2.5 px-3 text-left">Region</th>
                    <th className="py-2.5 px-3 text-left">Primary Fuel</th>
                    <th className="py-2.5 px-3 text-right">Area</th>
                    <th className="py-2.5 px-3 text-right">Score</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.sectorBreakdown.map((row) => (
                    <tr key={row.sector} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-200">{row.sector}</td>
                      <td className="py-2.5 px-3 text-slate-200">{row.name}</td>
                      <td className="py-2.5 px-3 text-slate-400">{row.primaryFuel}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">{row.areaHa} ha</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-100 tabular-nums">{row.riskScore}</td>
                      <td className="py-2.5 px-3 text-right">
                        <StatusBadge label={row.status} variant={RISK_VARIANT[row.status] || 'neutral'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
