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

/**
 * Side-by-side counterfactual charts: cumulative burned area timeline and metric bar comparison.
 */
export function ScenarioComparisonChart({ scenarios }) {
  // Build unified timeline rows by minute
  const minuteMap = new Map();
  for (const sc of scenarios) {
    for (const pt of sc.timeline || []) {
      const existing = minuteMap.get(pt.minute) || { minute: `T+${pt.minute}m`, minuteNum: pt.minute };
      existing[sc.id] = pt.burnedHa;
      minuteMap.set(pt.minute, existing);
    }
  }
  const timelineData = Array.from(minuteMap.values()).sort((a, b) => a.minuteNum - b.minuteNum);

  const barData = scenarios.map((sc) => ({
    name: sc.id.charAt(0).toUpperCase() + sc.id.slice(1),
    burnedAreaHa: sc.burnedAreaHa,
    containmentMin: sc.containmentTimeMin,
    resourceScore: sc.resourceScore,
  }));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Panel
        title="Burned Area Progression (Counterfactual)"
        subtitle="Cumulative hectares across strategy timelines"
      >
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timelineData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis
                dataKey="minute"
                stroke={CHART_COLORS.axis}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <YAxis
                stroke={CHART_COLORS.axis}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                unit=" ha"
              />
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
      </Panel>

      <Panel
        title="Strategy Outcome Comparison"
        subtitle="Burned area (ha), containment time (min), resource index"
      >
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis
                dataKey="name"
                stroke={CHART_COLORS.axis}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <YAxis stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="burnedAreaHa" name="Burned (ha)" fill={CHART_COLORS.fire} radius={[3, 3, 0, 0]} />
              <Bar dataKey="containmentMin" name="Containment (min)" fill={CHART_COLORS.orange} radius={[3, 3, 0, 0]} />
              <Bar dataKey="resourceScore" name="Resource Index" fill={CHART_COLORS.info} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}
