import { Activity, Clock, Droplets, Route } from 'lucide-react';
import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { SpreadTimelineChart } from '../components/analytics/SpreadTimelineChart';
import { ResourceAllocationChart } from '../components/analytics/ResourceAllocationChart';
import { RiskDistributionChart } from '../components/analytics/RiskDistributionChart';
import { ContainmentChart } from '../components/analytics/ContainmentChart';

export function MissionAnalyticsPage() {
  const { analytics, spreadHistory, scenarios, scenariosSource, statistics } = useFireline();

  if (!analytics) {
    return <div className="text-xs font-mono text-slate-400 p-4">Loading mission analytics…</div>;
  }

  // Prefer live accumulated history once simulation has progressed past 2 points
  const timelineData =
    spreadHistory.length >= 2 ? spreadHistory : analytics.spread_timeline;

  const activeScenario =
    scenarios.find((s) => s.id === 'optimised') || scenarios[0] || null;

  const kpis = {
    burned_area_ha:
      statistics.burned_area_ha > 0
        ? statistics.burned_area_ha
        : activeScenario?.burned_area_ha ?? analytics.kpis.burned_area_ha,
    containment_time_min:
      activeScenario?.containment_time_min ?? analytics.kpis.containment_time_min,
    resources_consumed:
      activeScenario?.resources_consumed ?? analytics.kpis.resources_consumed,
    travel_distance_km:
      activeScenario?.travel_distance_km ?? analytics.kpis.travel_distance_km,
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      <DemoBanner
        message={
          scenariosSource === 'backend'
            ? 'Live simulation spread series combined with backend scenario KPIs. Dedicated analytics endpoint pending.'
            : 'Demo Mission Analytics — live simulation step history merges automatically as the twin runs. Scenario & fleet charts use Demo fixtures until backend analytics endpoint is confirmed.'
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Burned Area"
          value={kpis.burned_area_ha}
          unit="ha"
          meta={`Containment: ${statistics.containment_pct}%`}
          icon={Activity}
          tone="fire"
        />
        <MetricCard
          label="Containment Time"
          value={kpis.containment_time_min}
          unit="min"
          meta="Scenario benchmark target"
          icon={Clock}
          tone="warning"
        />
        <MetricCard
          label="Resources Consumed"
          value={kpis.resources_consumed}
          unit="idx"
          meta="Normalized suppression index"
          icon={Droplets}
          tone="neutral"
        />
        <MetricCard
          label="Travel Distance"
          value={Number(kpis.travel_distance_km).toFixed(1)}
          unit="km"
          meta="Cumulative unit dispatch distance"
          icon={Route}
          tone="safe"
        />
      </div>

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
