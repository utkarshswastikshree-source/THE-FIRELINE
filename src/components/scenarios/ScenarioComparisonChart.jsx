import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../constants/theme';
import { Panel } from '../common/Panel';

const SCENARIO_LINE_COLORS = {
  baseline: CHART_COLORS.fire,
  manual: CHART_COLORS.warning,
  optimised: CHART_COLORS.safe,
};

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded border px-3 py-2 text-xs font-mono shadow-lg"
      style={{
        backgroundColor: CHART_COLORS.tooltipBg,
        borderColor: CHART_COLORS.tooltipBorder,
      }}
    >
      <div className="text-slate-300 font-semibold mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span style={{ color: entry.color }}>{entry.name}</span>
          <span className="text-slate-100 tabular-nums">
            {entry.value}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ScenarioComparisonChart({ scenarios }) {
  const minuteMap = new Map();
  for (const sc of scenarios) {
    for (const pt of sc.timeline || []) {
      const minute = pt.minute;
      const existing = minuteMap.get(minute) || { minute: `T+${minute}m`, minuteNum: minute };
      existing[sc.id] = pt.burned_ha ?? pt.burnedHa ?? null;
      minuteMap.set(minute, existing);
    }
  }
  const timelineData = Array.from(minuteMap.values()).sort((a, b) => a.minuteNum - b.minuteNum);

  const barData = scenarios.map((sc) => ({
    name: sc.id.charAt(0).toUpperCase() + sc.id.slice(1),
    burnedAreaHa: sc.burned_area_ha ?? sc.burnedAreaHa ?? null,
    containmentMin: sc.containment_time_min ?? sc.containmentTimeMin ?? null,
    resourcesConsumed: sc.resources_consumed ?? sc.resourceScore ?? null,
    travelDistanceKm: sc.travel_distance_km ?? null,
  }));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Panel
        title="Burned Area Progression (Counterfactual)"
        subtitle="Unavailable until suppression effects are modelled"
      >
        {timelineData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-center text-xs text-slate-400">
            No counterfactual fire timeline is available. The current engine does not simulate suppression effects.
          </div>
        ) : (
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timelineData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis dataKey="minute" stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} unit=" ha" />
              <Tooltip content={<ChartTooltip suffix=" ha" />} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              {scenarios.map((sc) => (
                <Line
                  key={sc.id}
                  type="monotone"
                  dataKey={sc.id}
                  name={sc.name}
                  stroke={SCENARIO_LINE_COLORS[sc.id] || CHART_COLORS.info}
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        )}
      </Panel>

      <Panel
        title="Strategy Outcome Comparison"
        subtitle="Allocated capacity and estimated unit travel distance"
      >
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis dataKey="name" stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <YAxis stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="resourcesConsumed" name="Allocated Capacity" fill={CHART_COLORS.info} radius={[3, 3, 0, 0]} />
              <Bar dataKey="travelDistanceKm" name="Travel Distance (km)" fill={CHART_COLORS.orange} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}
