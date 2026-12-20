import { Panel } from '../common/Panel';

export function ScenarioDiffTable({ scenarios }) {
  const rows = [
    { label: 'Burned Area', render: (s) => s.burned_area_ha == null && s.burnedAreaHa == null ? 'Not measured' : `${s.burned_area_ha ?? s.burnedAreaHa} ha` },
    { label: 'Protected Area', render: (s) => s.protected_area_ha == null && s.protectedAreaHa == null ? 'Not measured' : `${(s.protected_area_ha ?? s.protectedAreaHa).toLocaleString()} ha` },
    { label: 'Containment Time', render: (s) => s.containment_time_min == null && s.containmentTimeMin == null ? 'Not measured' : `${s.containment_time_min ?? s.containmentTimeMin} min` },
    { label: 'Final Containment', render: (s) => s.final_containment_pct == null && s.finalContainmentPct == null ? 'Not measured' : `${s.final_containment_pct ?? s.finalContainmentPct}%` },
    { label: 'Resources Consumed', render: (s) => s.resources_consumed == null && s.resourceScore == null ? '—' : `${s.resources_consumed ?? s.resourceScore} capacity` },
    { label: 'Total Travel Distance', render: (s) => s.travel_distance_km == null ? '—' : `${Number(s.travel_distance_km).toFixed(1)} km` },
    { label: 'Water Discharged', render: (s) => s.water_used_liters == null && s.waterUsedLiters == null ? 'Not measured' : `${((s.water_used_liters ?? s.waterUsedLiters) / 1000).toFixed(0)} kL` },
    { label: 'Units Deployed', render: (s) => `${s.units_deployed ?? s.unitsDeployed ?? 0}` },
    { label: 'Retardant Drops', render: (s) => s.retardant_drops == null && s.retardantDrops == null ? 'Not measured' : `${s.retardant_drops ?? s.retardantDrops}` },
    { label: 'Firebreak Constructed', render: (s) => s.firebreak_length_km == null && s.firebreakLengthKm == null ? 'Not measured' : `${Number(s.firebreak_length_km ?? s.firebreakLengthKm).toFixed(1)} km` },
  ];

  return (
    <Panel
      title="Side-by-Side Scenario Matrix"
      subtitle="Live dispatch metrics; unsupported wildfire outcome metrics are marked Not measured"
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
