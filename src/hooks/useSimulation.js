import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { simulationService } from '../services/simulationService';
import { computeGridMetrics } from '../types/schemas';

/**
 * Central state controller for the Digital Twin simulation.
 * Completely decoupled from HTML Canvas drawing logic.
 */
export function useSimulation({ isDemoMode }) {
  const [simState, setSimState] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1); // 0.5x | 1x | 2x | 4x
  const [error, setError] = useState(null);

  // Canvas view & layer toggles
  const [showGrid, setShowGrid] = useState(true);
  const [showPrediction, setShowPrediction] = useState(true);
  const [showRiskOverlay, setShowRiskOverlay] = useState(false);
  const [showUnits, setShowUnits] = useState(true);
  const [showLabels, setShowLabels] = useState(false);
  const [firebreakBrush, setFirebreakBrush] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [selectedCell, setSelectedCell] = useState({ x: 24, y: 26 });

  const stepInFlightRef = useRef(false);
  const simStateRef = useRef(simState);
  simStateRef.current = simState;

  // Initial load or when backend connection mode changes
  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    simulationService
      .getState({ useDemo: isDemoMode })
      .then((state) => {
        if (!active) return;
        setSimState(state);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load simulation state');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isDemoMode]);

  const stepForward = useCallback(async () => {
    if (stepInFlightRef.current) return;
    const current = simStateRef.current;
    if (!current) return;
    if (current.totalSteps !== null && current.stepIndex >= current.totalSteps - 1) {
      setIsPlaying(false);
      return;
    }

    stepInFlightRef.current = true;
    try {
      const next = await simulationService.step({
        currentStep: current.stepIndex,
        steps: 1,
        useDemo: isDemoMode,
      });
      setSimState(next);
      if (next.totalSteps !== null && next.stepIndex >= next.totalSteps - 1) {
        setIsPlaying(false);
      }
    } catch (err) {
      setError(err?.message || 'Step execution failed');
      setIsPlaying(false);
    } finally {
      stepInFlightRef.current = false;
    }
  }, [isDemoMode]);

  const resetSimulation = useCallback(async () => {
    setIsPlaying(false);
    setError(null);
    try {
      const initial = await simulationService.reset({
        scenarioId: simStateRef.current?.scenarioId,
        useDemo: isDemoMode,
      });
      setSimState(initial);
    } catch (err) {
      setError(err?.message || 'Reset failed');
    }
  }, [isDemoMode]);

  const jumpToStep = useCallback(
    async (stepIndex) => {
      setIsPlaying(false);
      try {
        const next = await simulationService.getState({
          stepIndex,
          useDemo: isDemoMode,
        });
        setSimState(next);
      } catch (err) {
        setError(err?.message || 'Unable to load requested step');
      }
    },
    [isDemoMode]
  );

  const handleCellAction = useCallback(
    async (x, y) => {
      setSelectedCell({ x, y });
      if (!firebreakBrush || !simStateRef.current) return;
      try {
        const updated = await simulationService.toggleFirebreakCell({
          x,
          y,
          currentStep: simStateRef.current.stepIndex,
          useDemo: isDemoMode,
        });
        setSimState(updated);
      } catch (err) {
        setError(err?.message || 'Failed to update firebreak cell');
      }
    },
    [firebreakBrush, isDemoMode]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return undefined;
    const intervalMs = Math.max(200, Math.round(900 / playbackSpeed));
    const timer = setInterval(() => {
      stepForward();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed, stepForward]);

  const start = useCallback(() => {
    const current = simStateRef.current;
    if (current && current.totalSteps !== null && current.stepIndex >= current.totalSteps - 1) {
      simulationService
        .reset({ scenarioId: current.scenarioId, useDemo: isDemoMode })
        .then((fresh) => {
          setSimState(fresh);
          setIsPlaying(true);
        });
      return;
    }
    setIsPlaying(true);
  }, [isDemoMode]);

  const pause = useCallback(() => setIsPlaying(false), []);

  const zoomIn = useCallback(() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2)))), []);
  const zoomOut = useCallback(() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2)))), []);
  const resetZoom = useCallback(() => setZoom(1), []);

  const metrics = useMemo(() => {
    if (!simState?.grid) {
      return {
        activeFireCells: 0,
        activeFireHa: 0,
        burnedCells: 0,
        burnedAreaHa: 0,
        vegetationCells: 0,
        firebreakCells: 0,
        safeZoneCells: 0,
        waterCells: 0,
        highRiskCells: 0,
        highRiskHa: 0,
      };
    }
    return computeGridMetrics(simState.grid, simState.riskMap);
  }, [simState?.grid, simState?.riskMap]);

  return {
    simState,
    metrics,
    isPlaying,
    isLoading,
    error,
    playbackSpeed,
    setPlaybackSpeed,
    start,
    pause,
    stepForward,
    resetSimulation,
    jumpToStep,
    // View state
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
    firebreakBrush,
    setFirebreakBrush,
    zoom,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    hoveredCell,
    setHoveredCell,
    selectedCell,
    setSelectedCell,
    handleCellAction,
  };
}
