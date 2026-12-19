/**
 * Static demo fixtures for Risk Intelligence & Mission Analytics.
 * Member 2 (Analytics) and Member 3/4 (Backend/AI) can replace these via resourceService.js.
 */

export const DEMO_RISK_INTELLIGENCE = {
  dataSource: 'demo',
  sectorCompositeIndex: 82,
  rating: 'extreme',
  updatedAtIso: '2026-08-14T14:25:00.000Z',
  drivers: [
    { id: 'wind', label: 'NE Wind Gusting', value: '31 km/h', score: 88, trend: 'rising' },
    { id: 'humidity', label: 'Relative Humidity', value: '19%', score: 84, trend: 'falling' },
    { id: 'fuel', label: 'Canopy Fuel Moisture', value: '7.4%', score: 79, trend: 'falling' },
    { id: 'slope', label: 'Terrain Slope Factor', value: '18° avg', score: 72, trend: 'steady' },
  ],
  sectorBreakdown: [
    { sector: 'A1', name: 'NW Alpine Lake', riskScore: 26, areaHa: 256, primaryFuel: 'Water / Sparse', status: 'low' },
    { sector: 'B2', name: 'Pine Ridge North', riskScore: 91, areaHa: 256, primaryFuel: 'Dense Conifer', status: 'critical' },
    { sector: 'C2', name: 'North Ridge Approach', riskScore: 84, areaHa: 256, primaryFuel: 'Mixed Canopy', status: 'critical' },
    { sector: 'C3', name: 'Cedar Creek West', riskScore: 76, areaHa: 256, primaryFuel: 'Dense Conifer', status: 'high' },
    { sector: 'D1', name: 'North Ridge Station', riskScore: 68, areaHa: 256, primaryFuel: 'Cleared Buffer', status: 'high' },
    { sector: 'D3', name: 'East Basin River', riskScore: 31, areaHa: 256, primaryFuel: 'Water / Scrub', status: 'low' },
  ],
  adaptationSignals: [
    {
      id: 'SIG-01',
      severity: 'critical',
      title: 'Wind Bearing Shift Detected (Demo Signal)',
      detail: 'Illustrative shift +8° toward North Ridge Station buffer. Re-evaluate northern anchor in Member 4 engine.',
      timeLabel: 'T+20m',
    },
    {
      id: 'SIG-02',
      severity: 'warning',
      title: 'Aerial Retardant Refill Window',
      detail: 'AIR-07 scheduled to cycle back to East Basin Depot after drop loop 3.',
      timeLabel: 'T+25m',
    },
    {
      id: 'SIG-03',
      severity: 'info',
      title: 'Firebreak Progress Stable',
      detail: 'DOZ-02 extending static containment line along ridge contour in Sector C1.',
      timeLabel: 'T+25m',
    },
  ],
};

export const DEMO_MISSION_ANALYTICS = {
  dataSource: 'demo',
  spreadTimeline: [
    { minute: 0, activeHa: 24, burnedHa: 4, containmentPct: 14 },
    { minute: 15, activeHa: 38, burnedHa: 18, containmentPct: 20 },
    { minute: 30, activeHa: 52, burnedHa: 39, containmentPct: 27 },
    { minute: 45, activeHa: 64, burnedHa: 68, containmentPct: 33 },
    { minute: 60, activeHa: 71, burnedHa: 102, containmentPct: 40 },
    { minute: 75, activeHa: 68, burnedHa: 139, containmentPct: 48 },
    { minute: 90, activeHa: 59, burnedHa: 174, containmentPct: 56 },
    { minute: 105, activeHa: 46, burnedHa: 201, containmentPct: 67 },
    { minute: 120, activeHa: 34, burnedHa: 222, containmentPct: 78 },
  ],
  resourceAllocation: [
    { type: 'Engines', available: 1, engaged: 2, standby: 1, utilizationPct: 74 },
    { type: 'Ground Crews', available: 0, engaged: 2, standby: 0, utilizationPct: 88 },
    { type: 'Dozers', available: 0, engaged: 1, standby: 0, utilizationPct: 82 },
    { type: 'Aerial Tankers', available: 0, engaged: 1, standby: 0, utilizationPct: 69 },
    { type: 'Scout Drones', available: 0, engaged: 1, standby: 0, utilizationPct: 95 },
  ],
  riskDistribution: [
    { name: 'Low', cells: 2140, color: '#22c55e' },
    { name: 'Moderate', cells: 1086, color: '#eab308' },
    { name: 'High', cells: 612, color: '#f97316' },
    { name: 'Critical', cells: 258, color: '#ef4444' },
  ],
  kpis: {
    peakSpreadRateHaPerHr: 136,
    avgResponseTimeMin: 6.4,
    waterDischargedKL: 218,
    containmentEfficiencyPct: 84,
  },
};
