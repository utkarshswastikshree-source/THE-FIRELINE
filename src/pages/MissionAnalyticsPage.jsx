import { useEffect, useState } from 'react';
import { Activity, Clock, Droplets, ShieldCheck } from 'lucide-react';
import { resourceService } from '../services/resourceService';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { SpreadTimelineChart } from '../components/analytics/SpreadTimelineChart';
import { ResourceAllocationChart } from '../components/analytics/ResourceAllocationChart';
import { RiskDistributionChart } from '../components/analytics/RiskDistributionChart';
import { ContainmentChart } from '../components/analytics/ContainmentChart';

/**
 * View 5: Mission Analytics (Integration shell for Member 2).
 */
export function MissionAnalyticsPage({ isDemoMode }) {
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    let active = true;
    resourceService.getMissionAnalytics({ useDemo: isDemoMode }).then((res) => {
      if (active) setAnalytics(res);
    });
    return () => {
      active = false;
    };
  }, [isDemoMode]);

  if (!analytics) {
    return <div className="text-xs font-mono text-slate-400 p-4">Loading mission analytics…</div>;
  }

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {analytics.dataSource === 'demo' && (
        <DemoBanner message="Demo Mission Analytics — Recharts scaffold wired to resourceService.getMissionAnalytics() for Member 2 backend integration." />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Peak Spread Rate"
          value={analytics.kpis.peakSpreadRateHaPerHr}
          unit="ha/hr"
          meta="Illustrative demo peak window"
          icon={Activity}
          tone="fire"
        />
        <MetricCard
          label="Avg Unit Dispatch"
          value={analytics.kpis.avgResponseTimeMin}
          unit="min"
          meta="From alert trigger to flank arrival"
          icon={Clock}
          tone="warning"
        />
        <MetricCard
          label="Water Discharged"
          value={analytics.kpis.waterDischargedKL}
          unit="kL"
          meta="Combined engine & aerial drops"
          icon={Droplets}
          tone="neutral"
        />
        <MetricCard
          label="Containment Efficiency"
          value={analytics.kpis.containmentEfficiencyPct}
          unit="%"
          meta="Protected vs exposed flank ratio"
          icon={ShieldCheck}
          tone="safe"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SpreadTimelineChart data={analytics.spreadTimeline} />
        <ResourceAllocationChart data={analytics.resourceAllocation} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ContainmentChart data={analytics.spreadTimeline} />
        <RiskDistributionChart data={analytics.riskDistribution} />
      </div>
    </div>
  );
}
