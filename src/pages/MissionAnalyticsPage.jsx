import { Activity, Clock, Droplets, Route, ShieldCheck, Zap } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../constants/theme';
import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { Panel } from '../components/common/Panel';
import { SpreadTimelineChart } from '../components/analytics/SpreadTimelineChart';
import { ResourceAllocationChart } from '../components/analytics/ResourceAllocationChart';
import { RiskDistributionChart } from '../components/analytics/RiskDistributionChart';
import { ContainmentChart } from '../components/analytics/ContainmentChart';

function ResilienceTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded border px-3 py-2 text-xs font-mono"
      style={{ backgroundColor: CHART_COLORS.tooltipBg, borderColor: CHART_COLORS.tooltipBorder }}
    >
      <div className="text-slate-300 font-semibold mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="text-slate-100 tabular-nums">{entry.value}%</span>
        </div>
      ))}
    </div>
  );
}

export function MissionAnalyticsPage() {
  const {
    simState,
    analytics,
    spreadHistory,
    scenarios,
    scenariosSource,
    statistics,
  } = useFireline();

  if (!analytics) {
    return <div className="text-xs font-mono text-slate-400 p-4">Loading mission analytics…</div>;
  }

  const timelineData =
    spreadHistory.length >= 2 ? spreadHistory : analytics.spread_timeline;

  const original = simState?.original_strategy;
  const adapted = simState?.adapted_strategy;
  const events = simState?.disruption_events || [];
  const avgReplanMs = events.length
    ? Math.round(events.reduce((s, e) => s + (e.replanning_ms ?? 0), 0) / events.length)
    : 0;

  const activeScenario =
    scenarios.find((s) => s.id === 'optimised') || scenarios[0] || null;

  const kpis = {
    burned_area_ha:
      statistics.burned_area_ha > 0
        ? statistics.burned_area_ha
        : activeScenario?.burned_area_ha ?? analytics.kpis.burned_area_ha,
    additional_burned_ha: adapted?.additional_burned_ha ?? 0,
    replanning_ms: avgReplanMs || adapted?.replanning_time_ms || 0,
    resource_utilisation_pct:
      adapted?.resource_utilisation_pct ??
      original?.resource_utilisation_pct ??
      analytics.kpis.resources_consumed,
    containment_effectiveness_pct:
      adapted?.containment_effectiveness_pct ??
      statistics.containment_pct ??
      0,
    resilience_score:
      adapted?.resilience_score ?? original?.resilience_score ?? 88,
    coordination_score:
      adapted?.coordination_score ?? original?.coordination_score ?? 100,
    travel_distance_km:
      simState?.reallocation_summary?.total_travel_km ??
      activeScenario?.travel_distance_km ??
      analytics.kpis.travel_distance_km,
  };

  const resilienceComparisonData = [
    {
      metric: 'Resource Util.',
      original: original?.resource_utilisation_pct ?? 20,
      adapted: adapted?.resource_utilisation_pct ?? original?.resource_utilisation_pct ?? 20,
    },
    {
      metric: 'Containment Eff.',
      original: original?.containment_effectiveness_pct ?? 24,
      adapted: adapted?.containment_effectiveness_pct ?? statistics.containment_pct,
    },
    {
      metric: 'Coordination',
      original: original?.coordination_score ?? 100,
      adapted: adapted?.coordination_score ?? original?.coordination_score ?? 100,
    },
    {
      metric: 'Resilience',
      original: original?.resilience_score ?? 88,
      adapted: adapted?.resilience_score ?? original?.resilience_score ?? 88,
    },
  ];

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      <DemoBanner
        message={
          scenariosSource === 'backend'
            ? 'Live simulation spread series combined with backend scenario KPIs. Dedicated Wind Shift analytics endpoint pending.'
            : 'Demo Mission Analytics — live simulation step history and disruption resilience metrics update dynamically as you run THE WIND SHIFT scenario. Clearly labelled demo data.'
        }
      />

      {/* Core KPIs + Wind Shift Resilience Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3.5">
        <MetricCard
          label="Burned Area"
          value={kpis.burned_area_ha}
          unit="ha"
          meta={`Additional vs baseline: +${kpis.additional_burned_ha} ha`}
          icon={Activity}
          tone="fire"
        />
        <MetricCard
          label="Replanning Time"
          value={kpis.replanning_ms}
          unit="ms"
          meta={`${events.length} disruption event(s)`}
          icon={Zap}
          tone="warning"
        />
        <MetricCard
          label="Resource Utilisation"
          value={kpis.resource_utilisation_pct}
          unit="%"
          meta={`Travel: ${Number(kpis.travel_distance_km).toFixed(1)} km`}
          icon={Droplets}
          tone="neutral"
        />
        <MetricCard
          label="Containment Eff."
          value={kpis.containment_effectiveness_pct}
          unit="%"
          meta={`Original: ${original?.containment_effectiveness_pct ?? 24}%`}
          icon={ShieldCheck}
          tone="safe"
        />
        <MetricCard
          label="Resilience Score"
          value={kpis.resilience_score}
          unit="/100"
          meta={`Coordination: ${kpis.coordination_score}%`}
          icon={Clock}
          tone="orange"
        />
        <MetricCard
          label="Travel Distance"
          value={Number(kpis.travel_distance_km).toFixed(1)}
          unit="km"
          meta="Healthy fleet transit"
          icon={Route}
          tone="neutral"
        />
      </div>

      {/* Original vs Adapted Resilience Comparison Chart */}
      <Panel
        title="Original vs Adapted Resilience & Coordination"
        subtitle="Compares pre-disruption plan against adapted response after Wind Shift events (Demo Mode)"
      >
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={resilienceComparisonData}
              margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis
                dataKey="metric"
                stroke={CHART_COLORS.axis}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <YAxis
                domain={[0, 100]}
                stroke={CHART_COLORS.axis}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                unit="%"
              />
              <Tooltip content={<ResilienceTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="original" name="Original Strategy" fill={CHART_COLORS.info} radius={[3, 3, 0, 0]} barSize={24} />
              <Bar dataKey="adapted" name="Adapted Strategy" fill={CHART_COLORS.safe} radius={[3, 3, 0, 0]} barSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SpreadTimelineChart data={timelineData} />
        <ResourceAllocationChart data={analytics.resource_allocation} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ContainmentChart data={timelineData} />
        <RiskDistributionChart data={analytics.risk_distribution} />
      </div>
    </div>
  );
}
