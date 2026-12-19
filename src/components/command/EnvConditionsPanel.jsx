import { Droplets, Flame, Thermometer, Wind } from 'lucide-react';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

/**
 * Environmental telemetry card (wind, humidity, temperature, fuel moisture, FDI).
 */
export function EnvConditionsPanel({ environment }) {
  if (!environment) return null;

  const ratingVariant =
    environment.fireDangerRating === 'extreme'
      ? 'fire'
      : environment.fireDangerRating === 'high'
        ? 'orange'
        : environment.fireDangerRating === 'moderate'
          ? 'warning'
          : 'safe';

  const stats = [
    {
      label: 'Temperature',
      value: `${environment.temperatureC}°C`,
      sub: 'Ambient dry bulb',
      icon: Thermometer,
      accent: 'text-orange-400',
    },
    {
      label: 'Rel. Humidity',
      value: `${environment.humidityPct}%`,
      sub: 'Critical < 25%',
      icon: Droplets,
      accent: 'text-sky-400',
    },
    {
      label: 'Wind Vector',
      value: `${environment.windSpeedKmh} km/h`,
      sub: `${environment.windDirectionLabel} · ${environment.windDirectionDeg}°`,
      icon: Wind,
      accent: 'text-amber-300',
    },
    {
      label: 'Fuel Moisture',
      value: `${environment.fuelMoisturePct}%`,
      sub: `Drought Index ${environment.droughtIndex}`,
      icon: Flame,
      accent: 'text-red-400',
    },
  ];

  return (
    <Panel
      title="Environmental Conditions"
      subtitle="Live sector weather & fuel parameters"
      action={
        <StatusBadge
          label={`FDI ${environment.fireDangerIndex} · ${environment.fireDangerRating}`}
          variant={ratingVariant}
        />
      }
    >
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]"
            >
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

      {/* Wind compass readout bar */}
      <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
        <span className="text-slate-400">Composite Fire Danger Index</span>
        <div className="flex items-center gap-2 w-40">
          <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-orange-500 transition-all"
              style={{ width: `${Math.min(100, environment.fireDangerIndex)}%` }}
            />
          </div>
          <span className="font-mono text-slate-200 tabular-nums w-8 text-right">
            {environment.fireDangerIndex}
          </span>
        </div>
      </div>
    </Panel>
  );
}
