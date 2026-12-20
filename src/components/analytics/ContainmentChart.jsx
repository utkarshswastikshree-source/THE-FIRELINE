import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../constants/theme';
import { Panel } from '../common/Panel';

function TooltipBox({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded border px-3 py-2 text-xs font-mono"
      style={{ backgroundColor: CHART_COLORS.tooltipBg, borderColor: CHART_COLORS.tooltipBorder }}
    >
      <div className="text-slate-300 font-semibold mb-1">T+{label}m</div>
      <div className="text-emerald-300 tabular-nums">Contained: {payload[0].value}%</div>
    </div>
  );
}

export function ContainmentChart({ data = [] }) {
  return (
    <Panel title="Containment Trajectory" subtitle="Estimated perimeter control progression over time">
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
            <XAxis dataKey="minute" stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}m`} />
            <YAxis domain={[0, 100]} stroke={CHART_COLORS.axis} tick={{ fontSize: 11, fill: '#94a3b8' }} unit="%" />
            <Tooltip content={<TooltipBox />} />
            <Line type="monotone" dataKey="containment_pct" name="Containment" stroke={CHART_COLORS.safe} strokeWidth={2.4} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
