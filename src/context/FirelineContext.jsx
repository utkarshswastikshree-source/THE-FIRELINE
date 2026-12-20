import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SIMULATION_STATUS, TIMESTEP_MINUTES } from '../constants/grid';
import { API_BASE_URL, checkBackendHealth } from '../services/apiClient';
import { environmentService } from '../services/environmentService';
import { simulationService } from '../services/simulationService';
import { emergencyEventService } from '../services/emergencyEventService';
import { predictionService } from '../services/predictionService';
import { agentService } from '../services/agentService';
import { scenarioService } from '../services/scenarioService';
import { resourceService } from '../services/resourceService';
import {
  advanceWindShiftStep,
  applyDisruptionEvent,
  initializeWindShiftMetadata,
} from '../demo/windShiftEngine';
import {
  computeContractStatistics,
  mergeChangedCells,
  normalizeAgent,
  normalizeStatus,
} from '../types/schemas';

const FirelineContext = createContext(null);

/**
 * Shared React Context holding Contract v1 simulation, environment, prediction,
 * agents, scenarios, and connection state so all five screens stay synchronized.
 */
export function FirelineProvider({ children }) {
  // Backend connection state
  const [backendStatus, setBackendStatus] = useState({
    state: 'checking', // 'checking' | 'connected' | 'demo'
    connected: false,
    baseUrl: API_BASE_URL,
    latencyMs: null,
    backendState: null,
    reason: null,
    lastChecked: null,
  });

  // Core simulation state (Contract v1)
  const [simState, setSimState] = useState(null);
  const [environment, setEnvironment] = useState(null);
  const [agents, setAgents] = useState([]);
  const [agentsSource, setAgentsSource] = useState('demo');
  const [prediction, setPrediction] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  const [scenariosSource, setScenariosSource] = useState('demo');
  const [scenariosPending, setScenariosPending] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [spreadHistory, setSpreadHistory] = useState([]);

  // Loading & error tracking
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({});
  const [error, setError] = useState(null);
  const [allocationNotice, setAllocationNotice] = useState(null);
  const [disruptionNotice, setDisruptionNotice] = useState(null);

  // Playback & interaction state shared across Digital Twin & Command Centre
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [showPrediction, setShowPrediction] = useState(true);
  const [showRiskOverlay, setShowRiskOverlay] = useState(false);
  const [showUnits, setShowUnits] = useState(true);
  const [showLabels, setShowLabels] = useState(false);
  const [firebreakMode, setFirebreakMode] = useState(false);
  const [pendingFirebreaks, setPendingFirebreaks] = useState([]); // staged { row, col } until backend endpoint confirmed
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredCell, setHoveredCell] = useState(null);
  const [selectedCell, setSelectedCell] = useState({ row: 26, col: 24 });

  // Refs to prevent duplicate overlapping requests
  const inFlightRef = useRef({});
  const simStateRef = useRef(simState);
  simStateRef.current = simState;

  const isDemoMode = !backendStatus.connected;

  const setActionBusy = (key, busy) => {
    setActionLoading((prev) => ({ ...prev, [key]: busy }));
  };

  /** Append or update point in live spread history series. */
  const recordHistoryPoint = useCallback((state, stats) => {
    const minute = state?.elapsed_minutes ?? (state?.current_step ?? 0) * TIMESTEP_MINUTES;
    setSpreadHistory((prev) => {
      const point = {
        minute,
        burning_ha: stats.burning_area_ha,
        burned_ha: stats.burned_area_ha,
        baseline_burned_ha: state?.original_strategy?.burned_area_ha ?? stats.burned_area_ha,
        containment_pct: stats.containment_pct,
      };
      const idx = prev.findIndex((p) => p.minute === minute);
      if (idx >= 0) {
        const copy = prev.slice();
        copy[idx] = point;
        return copy;
      }
      return [...prev, point].sort((a, b) => a.minute - b.minute);
    });
  }, []);

  /**
   * Merge an incoming Contract v1 simulation payload into state.
   * Uses incremental `changed_cells` merge whenever present so the full 64×64 grid
   * is loaded initially and NOT replaced on every subsequent step!
   */
  const applySimulationPayload = useCallback(
    (payload, { forceFullGrid = false } = {}) => {
      if (!payload) return;

      setSimState((prev) => {
        const isDeltaUpdate =
          !forceFullGrid &&
          payload.update_mode === 'delta' &&
          Array.isArray(payload.changed_cells);
        const hasChangedCells = isDeltaUpdate && Array.isArray(prev?.cells);

        const nextCells = hasChangedCells
          ? mergeChangedCells(prev.cells, payload.changed_cells)
          : Array.isArray(payload.cells)
            ? payload.cells
            : prev?.cells ?? [];

        const nextAgents = Array.isArray(payload.agents)
          ? payload.agents.map(normalizeAgent).filter(Boolean)
          : prev?.agents ?? [];

        const nextStats = computeContractStatistics(
          nextCells,
          payload.statistics ?? null,
          nextAgents
        );

        const nextState = {
          ...(prev || {}),
          ...payload,
          status: normalizeStatus(payload.status),
          cells: nextCells,
          agents: nextAgents,
          statistics: nextStats,
          last_merge_count: isDeltaUpdate ? payload.changed_cells.length : 0,
          update_mode: isDeltaUpdate ? 'delta' : 'full',
        };

        if (payload.environment) {
          setEnvironment({
            ...payload.environment,
            dataSource: payload.dataSource,
            endpointPending: payload.endpointPending,
          });
        }
        if (nextAgents.length > 0) {
          setAgents(nextAgents);
          setAgentsSource(payload.dataSource || 'demo');
        }

        recordHistoryPoint(nextState, nextStats);
        return nextState;
      });
    },
    [recordHistoryPoint]
  );

  /** Probe FastAPI /api/v1/health */
  const checkConnection = useCallback(async () => {
    setBackendStatus((prev) => ({ ...prev, state: 'checking' }));
    const res = await checkBackendHealth();
    setBackendStatus({
      state: res.connected ? 'connected' : 'demo',
      connected: res.connected,
      baseUrl: res.baseUrl,
      latencyMs: res.latencyMs ?? null,
      backendState: res.backendState ?? null,
      reason: res.reason ?? null,
      lastChecked: new Date(),
    });
    return res;
  }, []);

  /** Load initial state across all Contract v1 services when connection resolves. */
  const loadInitialWorkspace = useCallback(
    async (useDemo) => {
      setIsLoading(true);
      setError(null);
      try {
        const stateRes = await simulationService.getState({ useDemo, stepIndex: 0 });
        const [envRes, agentRes, predRes, analyticsRes] = await Promise.all([
          environmentService.getEnvironment({ useDemo, stepIndex: 0 }),
          agentService.getAgents({ useDemo, stepIndex: 0, simulationId: stateRes.simulation_id }),
          predictionService.requestPrediction({
            useDemo,
            simulationId: stateRes.simulation_id,
            currentStep: 0,
            cells: stateRes.cells,
            environment: stateRes.environment,
          }),
          resourceService.getMissionAnalytics({ useDemo, simulationId: stateRes.simulation_id }),
        ]);
        // Prediction generation stores the versioned prediction + demand snapshots
        // required by the read-only backend comparison endpoint.
        const scenarioRes = await scenarioService.compareScenarios({
          useDemo,
          simulationId: stateRes.simulation_id,
        });

        setSpreadHistory([]);
        const initialSim =
          stateRes.dataSource === 'demo'
            ? { ...initializeWindShiftMetadata(stateRes), total_steps: 37 }
            : stateRes;

        applySimulationPayload(initialSim, { forceFullGrid: true });
        setEnvironment(initialSim.environment || envRes);
        if (initialSim.dataSource === 'demo') {
          setAgents(initialSim.agents);
          setAgentsSource('demo');
          setPrediction(initialSim.risk_intelligence);
        } else {
          setAgents(agentRes.agents);
          setAgentsSource(agentRes.dataSource);
          setPrediction(predRes);
        }
        setScenarios(scenarioRes.scenarios);
        setScenariosSource(scenarioRes.dataSource);
        setScenariosPending(Boolean(scenarioRes.endpointPending));
        setAnalytics(analyticsRes);
      } catch (err) {
        setError(err?.message || 'Failed to initialize THE FIRELINE workspace');
      } finally {
        setIsLoading(false);
      }
    },
    [applySimulationPayload]
  );

  // Initial health check once on mount
  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  // Reload workspace once backend probe settles (or when user reconnects)
  useEffect(() => {
    if (backendStatus.state === 'checking') return;
    loadInitialWorkspace(!backendStatus.connected);
  }, [backendStatus.state, backendStatus.connected, loadInitialWorkspace]);

  /** Guarded action runner preventing duplicate concurrent requests per key. */
  const runExclusive = useCallback(async (key, task) => {
    if (inFlightRef.current[key]) return null;
    inFlightRef.current[key] = true;
    setActionBusy(key, true);
    setError(null);
    try {
      return await task();
    } catch (err) {
      setError(err?.message || `Action "${key}" failed`);
      return null;
    } finally {
      inFlightRef.current[key] = false;
      setActionBusy(key, false);
    }
  }, []);

  const refreshAnalytics = useCallback(async (simulationId = simStateRef.current?.simulation_id) => {
    const current = simStateRef.current;
    const result = await resourceService.getMissionAnalytics({
      useDemo: current?.dataSource === 'demo' || isDemoMode,
      simulationId,
    });
    setAnalytics(result);
    return result;
  }, [isDemoMode]);
  const startSimulation = useCallback(
    () =>
      runExclusive('start', async () => {
        const current = simStateRef.current;
        if (current?.dataSource === 'demo' && current?.status === SIMULATION_STATUS.PAUSED) {
          setSimState((prev) => (prev ? { ...prev, status: SIMULATION_STATUS.RUNNING } : prev));
          return;
        }
        if (current?.dataSource === 'demo' && current?.status === SIMULATION_STATUS.IDLE) {
          setSimState((prev) => (prev ? { ...prev, status: SIMULATION_STATUS.RUNNING } : prev));
          return;
        }
        if (current?.status === SIMULATION_STATUS.PAUSED) {
          const res = await simulationService.resume({
            useDemo: isDemoMode,
            simulationId: current.simulation_id,
            currentStep: current.current_step,
          });
          applySimulationPayload(res);
          return;
        }
        if (current?.status === SIMULATION_STATUS.COMPLETED) {
          const resetRes = await simulationService.reset({
            useDemo: isDemoMode,
            simulationId: current.simulation_id,
          });
          setSpreadHistory([]);
          const fresh =
            resetRes.dataSource === 'demo'
              ? { ...initializeWindShiftMetadata(resetRes), total_steps: 37, status: SIMULATION_STATUS.RUNNING }
              : resetRes;
          applySimulationPayload(fresh, { forceFullGrid: true });
          if (fresh.dataSource === 'demo') {
            setPrediction(fresh.risk_intelligence);
          } else {
            const startRes = await simulationService.start({ useDemo: isDemoMode, simulationId: fresh.simulation_id });
            applySimulationPayload(startRes);
          }
          return;
        }
        const res = await simulationService.start({ useDemo: isDemoMode, simulationId: current?.simulation_id });
        if (res.dataSource === 'demo') {
          const enriched = { ...initializeWindShiftMetadata(res), total_steps: 37, status: SIMULATION_STATUS.RUNNING };
          applySimulationPayload(enriched, { forceFullGrid: true });
          setPrediction(enriched.risk_intelligence);
        } else {
          applySimulationPayload(res);
        }
      }),
    [applySimulationPayload, isDemoMode, runExclusive]
  );

  const pauseSimulation = useCallback(
    () =>
      runExclusive('pause', async () => {
        const current = simStateRef.current;
        if (!current) return;
        if (current.dataSource === 'demo') {
          setSimState((prev) => (prev ? { ...prev, status: SIMULATION_STATUS.PAUSED } : prev));
          return;
        }
        const res = await simulationService.pause({
          useDemo: isDemoMode,
          simulationId: current.simulation_id,
          currentStep: current.current_step,
        });
        applySimulationPayload(res);
      }),
    [applySimulationPayload, isDemoMode, runExclusive]
  );

  const stepSimulation = useCallback(
    () =>
      runExclusive('step', async () => {
        const current = simStateRef.current;
        if (!current) return;
        if (current.total_steps && current.current_step >= current.total_steps - 1) {
          setSimState((prev) => (prev ? { ...prev, status: SIMULATION_STATUS.COMPLETED } : prev));
          return;
        }

        // In Demo Mode, evolve LIVE state dynamically without losing disruptions/burned area
        if (current.dataSource === 'demo') {
          const next = advanceWindShiftStep(current);
          if (next.total_steps && next.current_step >= next.total_steps - 1) {
            next.status = SIMULATION_STATUS.COMPLETED;
          }
          setSimState(next);
          setAgents(next.agents);
          setEnvironment(next.environment);
          if (next.risk_intelligence) setPrediction(next.risk_intelligence);
          recordHistoryPoint(next, next.statistics);
          return;
        }

        const res = await simulationService.step({
          useDemo: isDemoMode,
          simulationId: current.simulation_id,
          currentStep: current.current_step,
        });
        applySimulationPayload(res);
        if (res.dataSource === 'backend') {
          // A prediction belongs to an exact timestep/grid version. Do not leave
          // the dashboard with an empty distribution after every simulation step:
          // reload the authoritative grid, then request a matching fresh prediction.
          const refreshedState = await simulationService.getState({
            useDemo: false,
            simulationId: res.simulation_id,
          });
          applySimulationPayload(refreshedState, { forceFullGrid: true });

          const predictionResult = await predictionService.requestPrediction({
            useDemo: false,
            simulationId: refreshedState.simulation_id,
            currentStep: refreshedState.current_step,
            horizonSteps: 2,
            cells: refreshedState.cells,
            environment: refreshedState.environment,
          });
          setPrediction(predictionResult);
          await refreshAnalytics(res.simulation_id);
        }
      }),
    [applySimulationPayload, isDemoMode, recordHistoryPoint, runExclusive]
  );

  const resetSimulation = useCallback(
    () =>
      runExclusive('reset', async () => {
        const current = simStateRef.current;
        const res = await simulationService.reset({
          useDemo: isDemoMode,
          simulationId: current?.simulation_id,
        });
        setSpreadHistory([]);
        setPendingFirebreaks([]);
        setDisruptionNotice(null);
        const fresh =
          res.dataSource === 'demo'
            ? { ...initializeWindShiftMetadata(res), total_steps: 37, disruption_events: [] }
            : res;
        applySimulationPayload(fresh, { forceFullGrid: true });
        if (fresh.dataSource === 'demo') {
          setPrediction(fresh.risk_intelligence);
          setAgents(fresh.agents);
          setEnvironment(fresh.environment);
        }
        await refreshAnalytics(fresh.simulation_id);
      }),
    [applySimulationPayload, isDemoMode, refreshAnalytics, runExclusive]
  );

  /**
   * Trigger an emergency disruption on the LIVE simulation WITHOUT resetting.
   * Backend event endpoint is not yet implemented; live backend mode surfaces an honest notice.
   */
  const triggerDisruption = useCallback(
    (type, options = {}) =>
      runExclusive('disruption', async () => {
        const current = simStateRef.current;
        if (!current) return null;

        if (current.dataSource === 'backend') {
          try {
            const applied = await emergencyEventService.apply({
              simulationId: current.simulation_id,
              type,
              options,
            });
            const refreshed = await simulationService.getState({
              useDemo: false,
              simulationId: current.simulation_id,
            });
            applySimulationPayload(refreshed, { forceFullGrid: true });

            const [unitSnapshot, predictionResult] = await Promise.all([
              agentService.getAgents({
                useDemo: false,
                simulationId: current.simulation_id,
              }),
              predictionService.requestPrediction({
                useDemo: false,
                simulationId: current.simulation_id,
                currentStep: refreshed.current_step,
                horizonSteps: 2,
                cells: refreshed.cells,
                environment: refreshed.environment,
              }),
            ]);

            if (unitSnapshot.dataSource === 'backend') {
              setAgents(unitSnapshot.agents);
              setAgentsSource('backend');
            }
            setPrediction(predictionResult);

            let allocationMessage = 'Prediction refreshed; allocation requires a valid live prediction.';
            if (predictionResult.available && predictionResult.dataSource === 'backend') {
              const allocationResult = await agentService.allocateAgents({
                useDemo: false,
                simulationId: current.simulation_id,
                prediction: predictionResult,
                constraints: null,
              });
              if (allocationResult.success && allocationResult.agents) {
                setAgents(allocationResult.agents);
                setAgentsSource('backend');
                allocationMessage = `Allocation updated: ${allocationResult.allocation?.summary?.deployed_units ?? 0} units deployed.`;
              } else {
                allocationMessage = allocationResult.reason || allocationMessage;
              }
            }

            await refreshAnalytics(current.simulation_id);
            setDisruptionNotice({
              tone: 'warning',
              message: `[LIVE] ${type.replaceAll('_', ' ')} applied. ${allocationMessage}`,
            });
            return applied.event;
          } catch (eventError) {
            setDisruptionNotice({
              tone: 'fire',
              message: eventError?.message || 'Live emergency event failed.',
            });
            return null;
          }
        }

        const { state: next, event, error: eventErr } = applyDisruptionEvent(current, type, options);
        if (eventErr) {
          setDisruptionNotice({ tone: 'fire', message: eventErr });
          return null;
        }

        setSimState(next);
        setEnvironment(next.environment);
        setAgents(next.agents);
        setAgentsSource('demo');
        if (next.risk_intelligence) {
          setPrediction(next.risk_intelligence);
        }
        recordHistoryPoint(next, next.statistics);
        setDisruptionNotice({
          tone: 'warning',
          message: `[DEMO] ${event.title} — replanned in ${event.replanning_ms} ms (${event.reassigned_units} units reassigned). Simulation continued from step ${next.current_step}.`,
        });
        return event;
      }),
    [applySimulationPayload, recordHistoryPoint, refreshAnalytics, runExclusive]
  );

  const jumpToStep = useCallback(
    (stepIndex) =>
      runExclusive('jump', async () => {
        const current = simStateRef.current;
        const res = await simulationService.getState({
          useDemo: isDemoMode,
          simulationId: current?.simulation_id,
          stepIndex,
        });
        if (res.dataSource === 'demo') {
          let state = { ...initializeWindShiftMetadata(res), total_steps: 37 };
          for (let i = 0; i < stepIndex; i += 1) {
            state = advanceWindShiftStep(state);
          }
          setSimState(state);
          setEnvironment(state.environment);
          setAgents(state.agents);
          if (state.risk_intelligence) setPrediction(state.risk_intelligence);
          recordHistoryPoint(state, state.statistics);
        } else {
          applySimulationPayload(res, { forceFullGrid: true });
        }
      }),
    [applySimulationPayload, isDemoMode, recordHistoryPoint, runExclusive]
  );

  const requestPrediction = useCallback(
    (horizonSteps = 2) =>
      runExclusive('predict', async () => {
        const current = simStateRef.current;
        if (current?.dataSource === 'demo' && current?.risk_intelligence) {
          setPrediction(current.risk_intelligence);
          return current.risk_intelligence;
        }
        const res = await predictionService.requestPrediction({
          useDemo: isDemoMode,
          simulationId: current?.simulation_id,
          currentStep: current?.current_step ?? 0,
          horizonSteps,
          cells: current?.cells,
          environment: current?.environment,
        });
        setPrediction(res);
        return res;
      }),
    [isDemoMode, runExclusive]
  );

  const allocateAgents = useCallback(
    () =>
      runExclusive('allocate', async () => {
        const current = simStateRef.current;
        const res = await agentService.allocateAgents({
          useDemo: isDemoMode,
          simulationId: current?.simulation_id,
          prediction,
          constraints: null,
        });
        if (res.agents) {
          setAgents(res.agents);
          setAgentsSource(res.dataSource);
        }
        if (res.success && res.dataSource === 'backend') {
          await refreshAnalytics(current?.simulation_id);
        }
        setAllocationNotice(
          res.success
            ? {
                tone: res.dataSource === 'backend' ? 'safe' : 'warning',
                message:
                  res.dataSource === 'backend'
                    ? 'Agent allocation updated via FastAPI backend.'
                    : res.note || 'Allocation previewed in Demo Mode.',
              }
            : {
                tone: 'fire',
                message: res.reason || 'Allocation failed.',
              }
        );
        return res;
      }),
    [isDemoMode, prediction, refreshAnalytics, runExclusive]
  );

  const refreshScenarios = useCallback(
    (scenarioIds = ['baseline', 'manual', 'optimised']) =>
      runExclusive('scenarios', async () => {
        const current = simStateRef.current;
        if (isDemoMode) {
          const demoResult = await scenarioService.compareScenarios({
            useDemo: true,
            simulationId: current?.simulation_id,
            scenarioIds,
          });
          setScenarios(demoResult.scenarios);
          setScenariosSource(demoResult.dataSource);
          setScenariosPending(Boolean(demoResult.endpointPending));
          return demoResult;
        }

        if (!current?.simulation_id) {
          const unavailable = {
            scenarios: [],
            dataSource: 'backend-unavailable',
            fallbackReason: 'No active backend simulation is available.',
          };
          setScenarios(unavailable.scenarios);
          setScenariosSource(unavailable.dataSource);
          setScenariosPending(false);
          return unavailable;
        }

        // A running simulation may advance between the last prediction and
        // the user's Re-compare click. Always fetch the latest server snapshot,
        // regenerate prediction + demand snapshots for that exact version,
        // and only then compare strategies.
        const latest = await simulationService.getState({
          useDemo: false,
          simulationId: current.simulation_id,
        });
        if (latest.dataSource !== 'backend' || !Array.isArray(latest.cells)) {
          throw new Error(latest.fallbackReason || 'Could not load the current backend simulation snapshot.');
        }

        const predictionResult = await predictionService.requestPrediction({
          useDemo: false,
          simulationId: latest.simulation_id,
          currentStep: latest.current_step,
          horizonSteps: 2,
          cells: latest.cells,
          environment: latest.environment,
        });
        if (!predictionResult.available || predictionResult.dataSource !== 'backend') {
          throw new Error(predictionResult.reason || 'Could not generate a current live prediction.');
        }

        applySimulationPayload(latest, { forceFullGrid: true });
        setEnvironment(latest.environment);
        setPrediction(predictionResult);

        const res = await scenarioService.compareScenarios({
          useDemo: false,
          simulationId: latest.simulation_id,
          scenarioIds,
        });
        setScenarios(res.scenarios);
        setScenariosSource(res.dataSource);
        setScenariosPending(Boolean(res.endpointPending));
        if (res.dataSource !== 'backend') {
          throw new Error(res.fallbackReason || 'Live scenario comparison failed.');
        }
        return res;
      }),
    [applySimulationPayload, isDemoMode, runExclusive]
  );

  /** Handle cell click: selects cell, or stages pending firebreak candidate (no unconfirmed backend POST). */
  const handleCellSelect = useCallback(
    (row, col) => {
      setSelectedCell({ row, col });
      if (!firebreakMode) return;
      setPendingFirebreaks((prev) => {
        const idx = prev.findIndex((p) => p.row === row && p.col === col);
        if (idx >= 0) {
          return prev.filter((_, i) => i !== idx);
        }
        return [...prev, { row, col }];
      });
    },
    [firebreakMode]
  );

  const clearPendingFirebreaks = useCallback(() => setPendingFirebreaks([]), []);

  // Playback interval when simulation status === 'running'
  const isPlaying = simState?.status === SIMULATION_STATUS.RUNNING;
  useEffect(() => {
    if (!isPlaying) return undefined;
    const intervalMs = Math.max(300, Math.round(1000 / playbackSpeed));
    const timer = setInterval(() => {
      if (!inFlightRef.current.step) {
        stepSimulation();
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed, stepSimulation]);

  // Zoom & pan helpers
  const zoomIn = useCallback(() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2)))), []);
  const zoomOut = useCallback(() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2)))), []);
  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const statistics = useMemo(() => {
    return simState?.statistics ?? computeContractStatistics(simState?.cells, null, agents);
  }, [simState?.statistics, simState?.cells, agents]);

  const value = useMemo(
    () => ({
      backendStatus,
      isDemoMode,
      checkConnection,
      simState,
      statistics,
      environment,
      agents,
      agentsSource,
      prediction,
      scenarios,
      scenariosSource,
      scenariosPending,
      analytics,
      refreshAnalytics,
      spreadHistory,
      isPlaying,
      isLoading,
      actionLoading,
      error,
      allocationNotice,
      clearAllocationNotice: () => setAllocationNotice(null),
      disruptionNotice,
      clearDisruptionNotice: () => setDisruptionNotice(null),
      // Actions
      startSimulation,
      pauseSimulation,
      stepSimulation,
      resetSimulation,
      jumpToStep,
      triggerDisruption,
      requestPrediction,
      allocateAgents,
      refreshScenarios,
      // Digital Twin UI controls
      playbackSpeed,
      setPlaybackSpeed,
      showGrid,
      setShowGrid,
      showPrediction,
      setShowPrediction,
      showRiskOverlay,
      setShowRiskOverlay,
      showUnits,
      setShowUnits,
      showLabels,
      setShowLabels,
      firebreakMode,
      setFirebreakMode,
      pendingFirebreaks,
      clearPendingFirebreaks,
      zoom,
      zoomIn,
      zoomOut,
      pan,
      setPan,
      resetView,
      hoveredCell,
      setHoveredCell,
      selectedCell,
      setSelectedCell,
      handleCellSelect,
    }),
    [
      backendStatus,
      isDemoMode,
      checkConnection,
      simState,
      statistics,
      environment,
      agents,
      agentsSource,
      prediction,
      scenarios,
      scenariosSource,
      scenariosPending,
      analytics,
      refreshAnalytics,
      spreadHistory,
      isPlaying,
      isLoading,
      actionLoading,
      error,
      allocationNotice,
      disruptionNotice,
      startSimulation,
      pauseSimulation,
      stepSimulation,
      resetSimulation,
      jumpToStep,
      triggerDisruption,
      requestPrediction,
      allocateAgents,
      refreshScenarios,
      playbackSpeed,
      showGrid,
      showPrediction,
      showRiskOverlay,
      showUnits,
      showLabels,
      firebreakMode,
      pendingFirebreaks,
      clearPendingFirebreaks,
      zoom,
      zoomIn,
      zoomOut,
      pan,
      resetView,
      hoveredCell,
      selectedCell,
      handleCellSelect,
    ]
  );

  return <FirelineContext.Provider value={value}>{children}</FirelineContext.Provider>;
}

export function useFireline() {
  const ctx = useContext(FirelineContext);
  if (!ctx) {
    throw new Error('useFireline must be used within a FirelineProvider');
  }
  return ctx;
}
