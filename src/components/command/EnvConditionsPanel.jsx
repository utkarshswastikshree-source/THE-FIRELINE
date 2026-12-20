import { Droplets, Flame, Thermometer, Wind } from 'lucide-react';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

/**
 * Environmental telemetry card (Contract v1 snake_case fields with fallback read).
 */
export function EnvConditionsPanel({ environment }) {
  if (!environment) return null;

  const temperature = environment.temperature_c ?? environment.temperatureC ?? 0;
  const humidity = environment.humidity_pct ?? environment.humidityPct ?? 0;
  const windSpeed = environment.wind_speed_kmh ?? environment.windSpeedKmh ?? 0;
  const windDirDeg = environment.wind_direction_deg ?? environment.windDirectionDeg ?? 0;
  const windDirLabel = environment.wind_direction_label ?? environment.windDirectionLabel ?? '';
  const fuelMoisture = environment.fuel_moisture_pct ?? environment.fuelMoisturePct ?? 0;
  const droughtIndex = environment.drought_index ?? environment.droughtIndex ?? 0;
  const fdi = environment.fire_danger_index ?? environment.fireDangerIndex ?? 0;
  const rating = environment.fire_danger_rating ?? environment.fireDangerRating ?? 'high';

  const ratingVariant =
    rating === 'critical' || rating === 'extreme'
      ? 'fire'
      : rating === 'high'
        ? 'orange'
        : rating === 'medium' || rating === 'moderate'
          ? 'warning'
          : 'safe';

  const stats = [
    {
      label: 'Temperature',
      value: `${temperature}°C`,
      sub: 'Ambient dry bulb',
      icon: Thermometer,
      accent: 'text-orange-400',
    },
    {
      label: 'Rel. Humidity',
      value: `${humidity}%`,
      sub: 'Critical < 25%',
      icon: Droplets,
      accent: 'text-sky-400',
    },
    {
      label: 'Wind Vector',
      value: `${windSpeed} km/h`,
      sub: `${windDirLabel} · ${windDirDeg}°`,
      icon: Wind,
      accent: 'text-amber-300',
    },
    {
      label: 'Fuel Moisture',
      value: `${fuelMoisture}%`,
      sub: `Drought Index ${droughtIndex}`,
      icon: Flame,
      accent: 'text-red-400',
    },
  ];

  return (
    <Panel
      title="Environmental Conditions"
      subtitle={
        environment.dataSource === 'backend'
          ? 'Live GET /api/v1/environment'
          : 'Demo fixture weather & fuel parameters'
      }
      action={<StatusBadge label={`FDI ${fdi} · ${rating}`} variant={ratingVariant} />}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.06em] text-slate-400">
                  {s.label}
                </span>
                <Icon className={`w-3.5 h-3.5 ${s.accent}`} />
              </div>
              <div className="mt-1.5 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                {s.value}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">{s.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
        <span className="text-slate-400">Composite Fire Danger Index</span>
        <div className="flex items-center gap-2 w-40">
          <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-orange-500 transition-all"
              style={{ width: `${Math.min(100, fdi)}%` }}
            />
          </div>
          <span className="font-mono text-slate-200 tabular-nums w-8 text-right">{fdi}</span>
        </div>
      </div>
    </Panel>
  );
}
