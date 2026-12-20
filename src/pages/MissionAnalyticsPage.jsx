import { useEffect } from 'react';
import { Activity, Clock, Droplets, ShieldCheck, Users } from 'lucide-react';
import { MetricCard } from '../components/common/MetricCard';
import { Panel } from '../components/common/Panel';
import { DemoBanner } from '../components/common/DemoBanner';
import { SpreadTimelineChart } from '../components/analytics/SpreadTimelineChart';
import { ResourceAllocationChart } from '../components/analytics/ResourceAllocationChart';
import { RiskDistributionChart } from '../components/analytics/RiskDistributionChart';
import { ContainmentChart } from '../components/analytics/ContainmentChart';
import { useFireline } from '../context/FirelineContext';
import {
  buildLiveMissionKpis,
  buildLiveResourceSummary,
  buildLiveRiskDistribution,
} from '../services/missionAnalytics';

export function MissionAnalyticsPage() {
  const {
    simState,
    analytics,
    spreadHistory,
    agents,
    prediction,
    statistics,
    refreshAnalytics,
  } = useFireline();

  // Refresh on page entry so analytics reflect the latest backend snapshot.
  useEffect(() => {
    if (simState?.simulation_id) {
      refreshAnalytics(simState.simulation_id);
    }
  }, [refreshAnalytics, simState?.simulation_id]);

  if (!analytics) {
    return <div className="text-xs font-mono text-slate-400 p-4">Loading mission analytics…</div>;
  }

  const isLive = simState?.dataSource === 'backend';
  const liveKpis = buildLiveMissionKpis({ cells: simState?.cells, agents, spreadHistory });
  const timelineData = spreadHistory.length
    ? spreadHistory
    : (isLive ? [] : analytics.spread_timeline);
  const riskDistribution = isLive
    ? buildLiveRiskDistribution(simState?.cells || [], prediction?.predictions || prediction?.predicted_cells || [])
    : analytics.risk_distribution;
  const resourceData = isLive
    ? buildLiveResourceSummary(agents)
    : analytics.resource_allocation;

  const display = isLive
    ? {
        burnedArea: analytics?.fire?.burned_area_ha ?? liveKpis.burned_area_ha,
        burningArea: analytics?.fire?.burning_area_ha ?? liveKpis.burning_area_ha,
        elapsed: analytics?.elapsed_minutes ?? liveKpis.elapsed_minutes,
        deployed: analytics?.resources?.deployed_units ?? liveKpis.deployed_units,
        totalUnits: analytics?.resources?.total_units ?? liveKpis.total_units,
      }
    : {
        burnedArea: statistics?.burned_area_ha ?? analytics.kpis.burned_area_ha,
        burningArea: timelineData.at(-1)?.burning_ha ?? '—',
        elapsed: timelineData.at(-1)?.minute ?? analytics.kpis.containment_time_min,
        deployed: agents.filter((agent) => ['engaged', 'deployed'].includes(String(agent.status).toLowerCase())).length,
        totalUnits: agents.length,
      };

  const unavailable = '—';

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      <DemoBanner
        message={
          isLive
            ? 'Live simulation measurements. Metrics not yet exposed by the backend are intentionally shown as unavailable.'
            : 'Demo Mission Analytics — illustrative fixture data. Values are not measured backend outcomes.'
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3.5">
        <MetricCard label="Burned Area" value={display.burnedArea} unit="ha" meta="Observed burned grid cells" icon={Activity} tone="fire" />
        <MetricCard label="Active Burning Area" value={display.burningArea} unit="ha" meta="Current burning cells; 1 cell = 1 ha" icon={Droplets} tone="warning" />
        <MetricCard label="Elapsed Simulation" value={display.elapsed ?? unavailable} unit={display.elapsed == null ? '' : 'min'} meta="Simulation clock" icon={Clock} tone="neutral" />
        <MetricCard label="Units Deployed" value={display.deployed} unit={display.totalUnits ? `/ ${display.totalUnits}` : ''} meta="Current registered fleet" icon={Users} tone="neutral" />
        <MetricCard label="Containment Time" value={isLive ? (analytics?.fire?.containment_time_minutes ?? unavailable) : analytics.kpis.containment_time_min} unit={isLive && analytics?.fire?.containment_time_minutes == null ? '' : 'min'} meta={isLive ? 'Recorded after observed ignition is contained' : 'Illustrative demo value'} icon={ShieldCheck} tone="safe" />
        <MetricCard label="Travel Distance" value={isLive ? (analytics?.movement?.cumulative_distance_m == null ? unavailable : (analytics.movement.cumulative_distance_m / 1000).toFixed(2)) : analytics.kpis.travel_distance_km} unit={isLive && analytics?.movement?.cumulative_distance_m == null ? '' : 'km'} meta={isLive ? 'Cumulative actual movement, not planned route estimates' : 'Illustrative demo value'} icon={Activity} tone="neutral" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SpreadTimelineChart data={timelineData} />
        <ResourceAllocationChart data={resourceData} live={isLive} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {isLive ? (
          <Panel title="Containment Status" subtitle="Based on observed ignition and active-fire state.">
            <div className="h-[220px] flex flex-col items-center justify-center gap-2 text-center">
              <div className="text-2xl font-semibold text-slate-100">
                {analytics?.fire?.containment_time_minutes == null
                  ? 'Not contained'
                  : `${analytics.fire.containment_time_minutes} min`}
              </div>
              <div className="max-w-sm text-xs text-slate-500">
                {analytics?.fire?.containment_time_minutes == null
                  ? 'Containment time is recorded only after an observed ignition has no remaining burning cells. Fixed-duration completion does not count as containment.'
                  : 'First recorded simulation time at which active burning reached zero after ignition.'}
              </div>
            </div>
          </Panel>
        ) : <ContainmentChart data={timelineData} />}
        <RiskDistributionChart data={riskDistribution} />
      </div>

      {isLive && (
        <Panel title="Resource & Optimization Metrics" subtitle="Backend-reported run-scoped measurements; unavailable values remain unreported.">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-300">
            <div className="rounded border border-slate-800 p-3">
              Resource consumption<br />
              <span className="text-slate-100 font-semibold">
                {analytics?.resources?.consumed_capacity == null
                  ? unavailable
                  : `${analytics.resources.consumed_capacity} ${analytics.resources.capacity_unit || ''}`}
              </span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Successful reallocations<br />
              <span className="text-slate-100 font-semibold">{analytics?.optimization?.reallocation_count ?? unavailable}</span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Total replanning time<br />
              <span className="text-slate-100 font-semibold">
                {analytics?.optimization?.total_replanning_time_ms == null ? unavailable : `${analytics.optimization.total_replanning_time_ms} ms`}
              </span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Average replanning time<br />
              <span className="text-slate-100 font-semibold">
                {analytics?.optimization?.average_replanning_time_ms == null ? unavailable : `${analytics.optimization.average_replanning_time_ms} ms`}
              </span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Last replanning time<br />
              <span className="text-slate-100 font-semibold">
                {analytics?.optimization?.last_replanning_time_ms == null ? unavailable : `${analytics.optimization.last_replanning_time_ms} ms`}
              </span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Protected area<br />
              <span className="text-slate-500">
                {analytics?.protection?.protected_area_ha == null ? 'Not measured — protected zones are not configured.' : `${analytics.protection.protected_area_ha} ha`}
              </span>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
