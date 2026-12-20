import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/**
 * Primary application shell with persistent command navigation and top telemetry bar.
 */
export function AppShell({
  activeView,
  onSelectView,
  backendStatus,
  onRetryConnection,
  simState,
  isPlaying,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#0a0f18] text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={onSelectView}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        backendStatus={backendStatus}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <TopBar
          activeView={activeView}
          onOpenMobile={() => setMobileMenuOpen(true)}
          backendStatus={backendStatus}
          onRetryConnection={onRetryConnection}
          simState={simState}
          isPlaying={isPlaying}
        />
        <main className="flex-1 overflow-y-auto p-4 lg:p-5 min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
