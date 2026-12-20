import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CHART_COLORS } from '../../constants/theme';
import { Panel } from '../common/Panel';

function TooltipBox({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div
      className="rounded border px-3 py-2 text-xs font-mono"
      style={{ backgroundColor: CHART_COLORS.tooltipBg, borderColor: CHART_COLORS.tooltipBorder }}
    >
      <span style={{ color: item.payload.color }}>{item.name}</span>:{' '}
      <span className="text-slate-100 tabular-nums">{item.value.toLocaleString()} cells</span>
    </div>
  );
}

export function RiskDistributionChart({ data = [] }) {
  const classifiedCells = data.reduce((sum, item) => sum + (Number(item.cells) || 0), 0);
  const hasRiskData = classifiedCells > 0;

  return (
    <Panel
      title="Sector Risk Distribution"
      subtitle={hasRiskData
        ? `Risk classification across ${classifiedCells.toLocaleString()} cells`
        : 'Risk classification unavailable'}
    >
      {hasRiskData ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.filter((item) => Number(item.cells) > 0)}
                  dataKey="cells"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={2}
                  stroke="#0a0f18"
                  strokeWidth={2}
                >
                  {data.filter((item) => Number(item.cells) > 0).map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<TooltipBox />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5">
            {data.map((item) => {
              const cells = Number(item.cells) || 0;
              const pct = (cells / classifiedCells) * 100;
              return (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-200">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {cells.toLocaleString()} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: item.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="h-[220px] flex flex-col items-center justify-center gap-2 px-5 text-center text-xs text-slate-500">
          <span className="text-slate-300 font-medium">No valid cell-level risk scores are available.</span>
          <span>Refresh prediction for the current simulation state to populate this distribution. Zero risk is not assumed when prediction data is missing.</span>
        </div>
      )}
    </Panel>
  );
}
