/**
 * Primary navigation definition matching the agreed 5-view architecture.
 */
export const NAV_ITEMS = Object.freeze([
  {
    id: 'command-centre',
    label: 'Command Centre',
    shortLabel: 'Command',
    description: 'Operational status, active zones, environment, fleet readiness',
    owner: 'Member 1',
    icon: 'LayoutDashboard',
  },
  {
    id: 'digital-twin',
    label: 'Digital Twin',
    shortLabel: 'Twin',
    description: 'Interactive 64×64 predictive wildfire canvas & controls',
    owner: 'Member 1',
    icon: 'Map',
  },
  {
    id: 'risk-intelligence',
    label: 'Risk Intelligence',
    shortLabel: 'Risk',
    description: 'Sector risk index, environmental drivers & adaptation signals',
    owner: 'Member 2 / 4',
    icon: 'AlertTriangle',
  },
  {
    id: 'response-lab',
    label: 'Response Laboratory',
    shortLabel: 'Lab',
    description: 'Counterfactual comparison: baseline, manual & optimised',
    owner: 'Member 1 / 4',
    icon: 'GitCompare',
  },
  {
    id: 'mission-analytics',
    label: 'Mission Analytics',
    shortLabel: 'Analytics',
    description: 'Burn progression, containment & resource utilization metrics',
    owner: 'Member 2',
    icon: 'BarChart3',
  },
]);
