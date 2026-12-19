import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { FirelineProvider, useFireline } from './context/FirelineContext';
import { CommandCentrePage } from './pages/CommandCentrePage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';
import { RiskIntelligencePage } from './pages/RiskIntelligencePage';
import { ResponseLabPage } from './pages/ResponseLabPage';
import { MissionAnalyticsPage } from './pages/MissionAnalyticsPage';

function FirelineAppShell() {
  const [activeView, setActiveView] = useState('command-centre');
  const { backendStatus, checkConnection, simState, isLoading } = useFireline();

  const renderPage = () => {
    switch (activeView) {
      case 'digital-twin':
        return <DigitalTwinPage />;
      case 'risk-intelligence':
        return <RiskIntelligencePage onNavigate={setActiveView} />;
      case 'response-lab':
        return <ResponseLabPage />;
      case 'mission-analytics':
        return <MissionAnalyticsPage />;
      case 'command-centre':
      default:
        return <CommandCentrePage onNavigate={setActiveView} />;
    }
  };

  return (
    <AppShell
      activeView={activeView}
      onSelectView={setActiveView}
      backendStatus={backendStatus}
      onRetryConnection={checkConnection}
      simState={simState}
    >
      {isLoading && !simState ? (
        <div className="h-full flex items-center justify-center text-xs font-mono text-slate-400">
          Initializing THE FIRELINE Contract v1 workspace…
        </div>
      ) : (
        renderPage()
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <FirelineProvider>
      <FirelineAppShell />
    </FirelineProvider>
  );
}
