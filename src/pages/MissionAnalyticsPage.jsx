import { Activity, Clock, Droplets, ShieldCheck, Users, Route } from 'lucide-react';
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

const UNAVAILABLE = '—';

function formatMetric(value, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) return UNAVAILABLE;
  return Number(value).toFixed(digits);
}

export function MissionAnalyticsPage() {
  const {
    simState,
    analytics,
    spreadHistory,
    agents,
    prediction,
    statistics,
  } = useFireline();

  if (!analytics) {
    return <div className="text-xs font-mono text-slate-400 p-4">Loading mission analytics…</div>;
  }

  const isLive = simState?.dataSource === 'backend';
  const isDemo = simState?.dataSource === 'demo';
  const isUnavailable = !isLive && !isDemo;
  const liveKpis = buildLiveMissionKpis({ cells: simState?.cells, agents, spreadHistory });
  const timelineData = isUnavailable
    ? []
    : spreadHistory.length
      ? spreadHistory
      : (isLive ? [] : analytics.spread_timeline || []);
  const riskDistribution = isLive
    ? buildLiveRiskDistribution(simState?.cells || [], prediction?.predictions || prediction?.predicted_cells || [])
    : (isDemo ? analytics.risk_distribution || [] : []);
  const resourceData = isLive
    ? buildLiveResourceSummary(agents)
    : (isDemo ? analytics.resource_allocation || [] : []);

  const display = isLive
    ? {
        burnedArea: analytics.fire?.burned_area_ha ?? liveKpis.burned_area_ha,
        burningArea: analytics.fire?.burning_area_ha ?? liveKpis.burning_area_ha,
        elapsed: analytics.elapsed_minutes ?? liveKpis.elapsed_minutes,
        deployed: analytics.resources?.deployed_units ?? liveKpis.deployed_units,
        totalUnits: analytics.resources?.total_units ?? liveKpis.total_units,
        containment: analytics.fire?.containment_time_minutes,
        protectedArea: analytics.protection?.protected_area_ha,
        consumedCapacity: analytics.resources?.consumed_capacity,
        capacityUnit: analytics.resources?.capacity_unit,
        travelKm: analytics.movement?.cumulative_distance_m == null
          ? null
          : analytics.movement.cumulative_distance_m / 1000,
      }
    : isDemo
    ? {
        burnedArea: statistics?.burned_area_ha ?? analytics.kpis?.burned_area_ha,
        burningArea: timelineData.at(-1)?.burning_ha,
        elapsed: timelineData.at(-1)?.minute ?? analytics.kpis?.containment_time_min,
        deployed: agents.filter((agent) => ['engaged', 'deployed'].includes(String(agent.status).toLowerCase())).length,
        totalUnits: agents.length,
        containment: analytics.kpis?.containment_time_min,
        protectedArea: null,
        consumedCapacity: null,
        capacityUnit: null,
        travelKm: analytics.kpis?.travel_distance_km,
      }
    : {
        burnedArea: null, burningArea: null, elapsed: null, deployed: null,
        totalUnits: null, containment: null, protectedArea: null,
        consumedCapacity: null, capacityUnit: null, travelKm: null,
      };

  const hasContainmentSeries = timelineData.some(
    (point) => Number.isFinite(Number(point.containment_pct))
      && point.containment_pct != null
  );

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      <DemoBanner
        live={isLive}
        message={
          isLive
            ? 'Live simulation measurements. Missing telemetry is shown as unavailable; no operational values are inferred.'
            : 'Demo Mission Analytics — illustrative fixture data. Values are not measured backend outcomes.'
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5">
        <MetricCard label="Burned Area" value={formatMetric(display.burnedArea)} unit="ha" meta="Observed burned grid cells" icon={Activity} tone="fire" />
        <MetricCard label="Active Burning Area" value={formatMetric(display.burningArea)} unit="ha" meta="Current burning cells" icon={Droplets} tone="warning" />
        <MetricCard label="Elapsed Simulation" value={display.elapsed ?? UNAVAILABLE} unit={display.elapsed == null ? '' : 'min'} meta="Simulation clock" icon={Clock} tone="neutral" />
        <MetricCard label="Units Deployed" value={display.deployed ?? UNAVAILABLE} unit={display.totalUnits == null ? '' : `/ ${display.totalUnits}`} meta="Currently deployed fleet" icon={Users} tone="neutral" />
        <MetricCard label="Containment Time" value={display.containment ?? UNAVAILABLE} unit={display.containment == null ? '' : 'min'} meta="Time to first observed zero-burning state" icon={ShieldCheck} tone="safe" />
        <MetricCard label="Protected Asset Area" value={formatMetric(display.protectedArea)} unit={display.protectedArea == null ? '' : 'ha'} meta="Mapped footprint, not area saved" icon={ShieldCheck} tone="safe" />
        <MetricCard label="Resource Consumed" value={formatMetric(display.consumedCapacity, 1)} unit={display.consumedCapacity == null ? '' : (display.capacityUnit || 'units')} meta="Completed current-run consumption" icon={Droplets} tone="orange" />
        <MetricCard label="Actual Travel Distance" value={formatMetric(display.travelKm)} unit={display.travelKm == null ? '' : 'km'} meta="Movement telemetry, not planned routes" icon={Route} tone="neutral" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SpreadTimelineChart data={timelineData} />
        <ResourceAllocationChart data={resourceData} live={isLive} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {hasContainmentSeries ? (
          <ContainmentChart data={timelineData} />
        ) : (
          <Panel title="Containment Trajectory" subtitle="Observed containment progression">
            <div className="h-[220px] flex flex-col items-center justify-center gap-2 text-center text-xs text-slate-500 px-5">
              <ShieldCheck className="h-6 w-6 text-slate-600" />
              <span>
                {isLive
                  ? 'The live API does not yet provide a measured containment-percentage time series. Containment time is reported separately when the fire reaches zero active burning cells.'
                  : 'No containment trajectory is available in this dataset.'}
              </span>
            </div>
          </Panel>
        )}
        <RiskDistributionChart data={riskDistribution} />
      </div>

      {isLive && (
        <Panel title="Optimization telemetry" subtitle="Measured optimizer execution time and successfully recorded reallocations.">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-300">
            <div className="rounded border border-slate-800 p-3">
              Successful reallocations<br />
              <span className="text-lg font-semibold text-white">{analytics.optimization?.reallocation_count ?? UNAVAILABLE}</span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Total optimizer time<br />
              <span className="text-lg font-semibold text-white">{analytics.optimization?.total_replanning_time_ms == null ? UNAVAILABLE : `${formatMetric(analytics.optimization.total_replanning_time_ms)} ms`}</span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Average optimizer time<br />
              <span className="text-lg font-semibold text-white">{analytics.optimization?.average_replanning_time_ms == null ? UNAVAILABLE : `${formatMetric(analytics.optimization.average_replanning_time_ms)} ms`}</span>
            </div>
            <div className="rounded border border-slate-800 p-3">
              Last optimizer time<br />
              <span className="text-lg font-semibold text-white">{analytics.optimization?.last_replanning_time_ms == null ? UNAVAILABLE : `${formatMetric(analytics.optimization.last_replanning_time_ms)} ms`}</span>
            </div>
          </div>
        </Panel>
      )}

      {isLive && (
        <Panel title="Data coverage and interpretation" subtitle="Important limits on what the current telemetry can claim.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
            <div className="rounded border border-slate-800 p-3">
              <div className="font-semibold text-slate-100 mb-1">Protected assets</div>
              The value is the mapped area of cells explicitly marked as protected assets. It does not measure damage avoided or area saved.
            </div>
            <div className="rounded border border-slate-800 p-3">
              <div className="font-semibold text-slate-100 mb-1">Resource consumption</div>
              Consumption is counted only when a unit assignment is completed and reports consumed capacity. Mixed capacity units are not aggregated.
            </div>
            <div className="rounded border border-slate-800 p-3">
              <div className="font-semibold text-slate-100 mb-1">Travel distance</div>
              Actual cumulative distance remains unavailable until movement telemetry is recorded. Planned route distance is not substituted.
            </div>
            <div className="rounded border border-slate-800 p-3">
              <div className="font-semibold text-slate-100 mb-1">Containment</div>
              Containment time is recorded only after ignition has occurred and no burning cells remain. A completed simulation with active fire is not containment.
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
