import { useEffect, useState } from 'react';
import { scenarioService } from '../services/scenarioService';
import { DemoBanner } from '../components/common/DemoBanner';
import { ScenarioCard } from '../components/scenarios/ScenarioCard';
import { ScenarioComparisonChart } from '../components/scenarios/ScenarioComparisonChart';
import { ScenarioDiffTable } from '../components/scenarios/ScenarioDiffTable';

/**
 * View 4: Counterfactual Response Laboratory (Member 1)
 * Side-by-side comparison of baseline, manual, and optimised firefighting strategies.
 */
export function ResponseLabPage({ isDemoMode }) {
  const [scenarios, setScenarios] = useState([]);
  const [dataSource, setDataSource] = useState('demo');
  const [selectedIds, setSelectedIds] = useState(['baseline', 'manual', 'optimised']);

  useEffect(() => {
    let active = true;
    scenarioService.listScenarios({ useDemo: isDemoMode }).then((res) => {
      if (!active) return;
      setScenarios(res.scenarios);
      setDataSource(res.dataSource);
    });
    return () => {
      active = false;
    };
  }, [isDemoMode]);

  const toggleScenario = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const activeScenarios = scenarios.filter((s) => selectedIds.includes(s.id));

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {dataSource === 'demo' && (
        <DemoBanner message="Counterfactual Demo Fixtures — outcomes compare static illustrative strategies. Connect /api/v1/scenarios/compare for live Member 4 optimiser runs." />
      )}

      {/* Strategy cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {scenarios.map((scenario) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            isSelected={selectedIds.includes(scenario.id)}
            onToggle={toggleScenario}
          />
        ))}
      </div>

      {/* Charts */}
      <ScenarioComparisonChart scenarios={activeScenarios} />

      {/* Side-by-side comparison table */}
      <ScenarioDiffTable scenarios={activeScenarios} />
    </div>
  );
}
