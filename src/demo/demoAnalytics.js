/**
 * Static demo fixtures for Risk Intelligence & Mission Analytics (Contract v1 aligned).
 * Risk categories: 'low' | 'medium' | 'high' | 'critical'. Timestep: 10 min.
 */

export const DEMO_RISK_INTELLIGENCE = {
  dataSource: 'demo',
  sector_risk_score: 0.82,
  risk_category: 'critical',
  updated_at: '2026-08-14T14:20:00.000Z',
  drivers: [
    { id: 'wind', label: 'NE Wind Gusting', value: '31 km/h', score: 0.88, trend: 'rising' },
    { id: 'humidity', label: 'Relative Humidity', value: '19%', score: 0.84, trend: 'falling' },
    { id: 'fuel', label: 'Canopy Fuel Moisture', value: '7.4%', score: 0.79, trend: 'falling' },
    { id: 'slope', label: 'Terrain Slope Factor', value: '18° avg', score: 0.72, trend: 'steady' },
  ],
  sector_breakdown: [
    { sector: 'A1', name: 'NW Alpine Lake', risk_score: 0.26, area_ha: 256, primary_fuel: 'Water / Sparse', risk_category: 'low' },
    { sector: 'B2', name: 'Pine Ridge North', risk_score: 0.91, area_ha: 256, primary_fuel: 'Dense Conifer', risk_category: 'critical' },
    { sector: 'C2', name: 'North Ridge Approach', risk_score: 0.84, area_ha: 256, primary_fuel: 'Mixed Canopy', risk_category: 'critical' },
    { sector: 'C3', name: 'Cedar Creek West', risk_score: 0.76, area_ha: 256, primary_fuel: 'Dense Conifer', risk_category: 'high' },
    { sector: 'D1', name: 'North Ridge Station', risk_score: 0.68, area_ha: 256, primary_fuel: 'Cleared Buffer', risk_category: 'high' },
    { sector: 'D3', name: 'East Basin River', risk_score: 0.44, area_ha: 256, primary_fuel: 'Scrub / Riparian', risk_category: 'medium' },
  ],
  adaptation_signals: [
    {
      id: 'SIG-01',
      severity: 'critical',
      title: 'Wind Bearing Shift Detected (Demo Signal)',
      detail: 'Illustrative shift +8° toward northern buffer. Awaiting Member 4 /api/v1/prediction integration.',
      time_label: 'T+20m',
    },
    {
      id: 'SIG-02',
      severity: 'warning',
      title: 'Aerial Retardant Refill Window',
      detail: 'AIR-07 scheduled to cycle back to East Basin Depot after drop loop 3.',
      time_label: 'T+30m',
    },
    {
      id: 'SIG-03',
      severity: 'info',
      title: 'Firebreak Progress Stable',
      detail: 'DOZ-02 extending static containment line along ridge contour in Sector C1.',
      time_label: 'T+30m',
    },
  ],
};

export const DEMO_MISSION_ANALYTICS = {
  dataSource: 'demo',
  spread_timeline: [
    { minute: 0, burning_ha: 21, burned_ha: 0, containment_pct: 14 },
    { minute: 20, burning_ha: 36, burned_ha: 14, containment_pct: 20 },
    { minute: 40, burning_ha: 50, burned_ha: 32, containment_pct: 26 },
    { minute: 60, burning_ha: 61, burned_ha: 56, containment_pct: 33 },
    { minute: 80, burning_ha: 69, burned_ha: 84, containment_pct: 39 },
    { minute: 100, burning_ha: 74, burned_ha: 112, containment_pct: 45 },
    { minute: 120, burning_ha: 68, burned_ha: 141, containment_pct: 52 },
    { minute: 150, burning_ha: 54, burned_ha: 186, containment_pct: 64 },
    { minute: 180, burning_ha: 42, burned_ha: 218, containment_pct: 74 },
  ],
  resource_allocation: [
    { type: 'Engines', utilization_pct: 74, travel_distance_km: 14.2 },
    { type: 'Ground Crews', utilization_pct: 88, travel_distance_km: 5.8 },
    { type: 'Dozers', utilization_pct: 82, travel_distance_km: 3.6 },
    { type: 'Aerial Tankers', utilization_pct: 69, travel_distance_km: 21.4 },
    { type: 'Scout Drones', utilization_pct: 95, travel_distance_km: 18.0 },
  ],
  risk_distribution: [
    { name: 'Low', cells: 2140, color: '#22c55e' },
    { name: 'Medium', cells: 1086, color: '#eab308' },
    { name: 'High', cells: 612, color: '#f97316' },
    { name: 'Critical', cells: 258, color: '#ef4444' },
  ],
  kpis: {
    burned_area_ha: 218,
    containment_time_min: 180,
    resources_consumed: 62,
    travel_distance_km: 63.0,
  },
};
