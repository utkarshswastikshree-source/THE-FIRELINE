import { Panel } from '../common/Panel';

/**
 * Side-by-side tabular comparison of all strategy parameters & deltas.
 */
export function ScenarioDiffTable({ scenarios }) {
  const rows = [
    { label: 'Burned Area', render: (s) => `${s.burnedAreaHa} ha` },
    { label: 'Protected Area', render: (s) => `${s.protectedAreaHa.toLocaleString()} ha` },
    { label: 'Containment Time', render: (s) => `${s.containmentTimeMin} min` },
    { label: 'Final Containment', render: (s) => `${s.finalContainmentPct}%` },
    { label: 'Resource Consumption Index', render: (s) => `${s.resourceScore} / 100` },
    { label: 'Water Discharged', render: (s) => `${(s.waterUsedLiters / 1000).toFixed(0)} kL` },
    { label: 'Units Deployed', render: (s) => `${s.unitsDeployed}` },
    { label: 'Retardant Drops', render: (s) => `${s.retardantDrops}` },
    { label: 'Firebreak Constructed', render: (s) => `${s.firebreakLengthKm.toFixed(1)} km` },
    { label: 'Structures Protected', render: (s) => `${s.structuresProtectedPct}%` },
  ];

  return (
    <Panel
      title="Side-by-Side Scenario Matrix"
      subtitle="Normalized comparison schema ready for Member 4 evaluation engine"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-[0.06em] text-slate-400">
              <th className="py-2.5 px-3 text-left font-semibold">Metric</th>
              {scenarios.map((sc) => (
                <th key={sc.id} className="py-2.5 px-3 text-right font-semibold text-slate-200">
                  {sc.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((row) => (
              <tr key={row.label} className="hover:bg-slate-800/30">
                <td className="py-2.5 px-3 text-slate-300 font-medium">{row.label}</td>
                {scenarios.map((sc) => (
                  <td
                    key={sc.id}
                    className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                      sc.id === 'optimised'
                        ? 'text-emerald-300 font-semibold'
                        : sc.id === 'baseline'
                          ? 'text-red-300'
                          : 'text-amber-200'
                    }`}
                  >
                    {row.render(sc)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
