import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { useBackendStatus } from './hooks/useBackendStatus';
import { useSimulation } from './hooks/useSimulation';
import { CommandCentrePage } from './pages/CommandCentrePage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';
import { RiskIntelligencePage } from './pages/RiskIntelligencePage';
import { ResponseLabPage } from './pages/ResponseLabPage';
import { MissionAnalyticsPage } from './pages/MissionAnalyticsPage';

export default function App() {
  const [activeView, setActiveView] = useState('command-centre');
  const { backendStatus, isDemoMode, checkConnection } = useBackendStatus();
  const sim = useSimulation({ isDemoMode });

  const renderPage = () => {
    switch (activeView) {
      case 'digital-twin':
        return <DigitalTwinPage sim={sim} isDemoMode={isDemoMode} />;
      case 'risk-intelligence':
        return (
          <RiskIntelligencePage
            isDemoMode={isDemoMode}
            onNavigate={setActiveView}
          />
        );
      case 'response-lab':
        return <ResponseLabPage isDemoMode={isDemoMode} />;
      case 'mission-analytics':
        return <MissionAnalyticsPage isDemoMode={isDemoMode} />;
      case 'command-centre':
      default:
        return (
          <CommandCentrePage
            simState={sim.simState}
            metrics={sim.metrics}
            isPlaying={sim.isPlaying}
            isDemoMode={isDemoMode}
            backendStatus={backendStatus}
            onNavigate={setActiveView}
            onFocusCell={(cell) => sim.setSelectedCell(cell)}
          />
        );
    }
  };

  return (
    <AppShell
      activeView={activeView}
      onSelectView={setActiveView}
      backendStatus={backendStatus}
      onRetryConnection={checkConnection}
      simState={sim.simState}
      isPlaying={sim.isPlaying}
    >
      {sim.isLoading && !sim.simState ? (
        <div className="h-full flex items-center justify-center text-xs font-mono text-slate-400">
          Initializing THE FIRELINE command shell…
        </div>
      ) : (
        renderPage()
      )}
    </AppShell>
  );
}
