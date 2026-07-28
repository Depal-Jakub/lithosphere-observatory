import { useEffect, useMemo, useRef, useState } from 'react';
import { AboutPanel } from './components/AboutPanel';
import { DataTable } from './components/DataTable';
import { FallbackScene } from './components/FallbackScene';
import { ExportDialog } from './components/ExportDialog';
import { Inspector } from './components/Inspector';
import { InstrumentRail } from './components/InstrumentRail';
import { IntroOverlay } from './components/IntroOverlay';
import { LayerPanel } from './components/LayerPanel';
import { MobileDock } from './components/MobileDock';
import { PerformancePanel } from './components/PerformancePanel';
import { SkeletonStage } from './components/common';
import { Timeline } from './components/Timeline';
import { TopTelemetry } from './components/TopTelemetry';
import { TransectProfilePanel } from './components/TransectProfilePanel';
import { loadObservatoryData } from './data/loaders';
import { EarthCutawayStage } from './scene/EarthCutawayStage';
import { useObservatoryStore } from './store/observatoryStore';
import type { EarthquakeEvent, ObservatoryData, RenderMode } from './types';
import { filterEarthquakes } from './utils/filtering';
import { sampleVolumeAt } from './utils/simulation';
import {
  clampTimelineEnd,
  timelinePlaybackStep,
} from './utils/timeline';
import { toggleFullscreen } from './utils/export';
import { detectWebGL } from './utils/webgl';

type WorkerResponse =
  | { type: 'wave'; arrivals: ReturnType<typeof useObservatoryStore.getState>['wave']['arrivals'] }
  | { type: 'transect'; profile: ReturnType<typeof useObservatoryStore.getState>['transectProfile'] };

export default function App() {
  const [data, setData] = useState<ObservatoryData | null>(null);
  const [stage, setStage] = useState('Loading shell');
  const [error, setError] = useState<string | null>(null);
  const [webgl, setWebgl] = useState({ supported: true, renderer: 'WebGL2' });
  const workerRef = useRef<Worker | null>(null);

  const minMagnitude = useObservatoryStore((state) => state.minMagnitude);
  const mode = useObservatoryStore((state) => state.mode);
  const depthRange = useObservatoryStore((state) => state.depthRange);
  const timelineRange = useObservatoryStore((state) => state.timelineRange);
  const currentTime = useObservatoryStore((state) => state.currentTime);
  const mechanism = useObservatoryStore((state) => state.mechanism);
  const selectedPlate = useObservatoryStore((state) => state.selectedPlate);
  const playing = useObservatoryStore((state) => state.playing);
  const playbackSpeed = useObservatoryStore((state) => state.playbackSpeed);
  const wave = useObservatoryStore((state) => state.wave);
  const transectPoints = useObservatoryStore((state) => state.transectPoints);
  const verticalExaggeration = useObservatoryStore((state) => state.verticalExaggeration);
  const selected = useObservatoryStore((state) => state.selected);
  const introComplete = useObservatoryStore((state) => state.introComplete);
  const liveMessage = useObservatoryStore((state) => state.liveMessage);
  const setCurrentTime = useObservatoryStore((state) => state.setCurrentTime);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const setWaveElapsed = useObservatoryStore((state) => state.setWaveElapsed);
  const setWaveArrivals = useObservatoryStore((state) => state.setWaveArrivals);
  const setTransectProfile = useObservatoryStore((state) => state.setTransectProfile);
  const setPlaying = useObservatoryStore((state) => state.setPlaying);
  const setMode = useObservatoryStore((state) => state.setMode);
  const setActiveTool = useObservatoryStore((state) => state.setActiveTool);
  const startWave = useObservatoryStore((state) => state.startWave);
  const setBoreholeDescent = useObservatoryStore((state) => state.setBoreholeDescent);
  const resetView = useObservatoryStore((state) => state.resetView);
  const setAboutOpen = useObservatoryStore((state) => state.setAboutOpen);
  const setRenderer = useObservatoryStore((state) => state.setRenderer);

  useEffect(() => {
    let cancelled = false;
    setStage('Loading PB2002 plates and observatory data');
    loadObservatoryData()
      .then((payload) => {
        if (cancelled) return;
        setStage('Validating local volume field');
        setData(payload);
        setStage('Observatory ready');
        const showcase =
          payload.earthquakes.events.find(
            (event) => event.id === 'us7000t3m7',
          ) ??
          [...payload.earthquakes.events].sort(
            (a, b) => b.magnitude - a.magnitude,
          )[0];
        if (showcase && !useObservatoryStore.getState().selected) {
          setSelected({ type: 'earthquake', id: showcase.id });
        }
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Unable to load observatory data.');
      });
    setWebgl(detectWebGL());
    return () => {
      cancelled = true;
    };
  }, [setSelected]);

  useEffect(() => {
    setRenderer(webgl.renderer);
  }, [setRenderer, webgl.renderer]);

  useEffect(() => {
    workerRef.current = new Worker(new URL('./workers/simulationWorker.ts', import.meta.url), { type: 'module' });
    workerRef.current.onmessage = (message: MessageEvent<WorkerResponse>) => {
      if (message.data.type === 'wave') setWaveArrivals(message.data.arrivals);
      if (message.data.type === 'transect') setTransectProfile(message.data.profile);
    };
    return () => workerRef.current?.terminate();
  }, [setTransectProfile, setWaveArrivals]);

  const filteredEvents = useMemo(() => {
    if (!data) return [];
    return filterEarthquakes(data.earthquakes.events, {
      minMagnitude,
      depthRange,
      timeRange: timelineRange,
      currentTime,
      mechanism,
      selectedPlate,
    });
  }, [currentTime, data, depthRange, mechanism, minMagnitude, selectedPlate, timelineRange]);

  useEffect(() => {
    if (!data || !selected || selected.type !== 'earthquake') return;
    const stillVisible = filteredEvents.some((event) => event.id === selected.id);
    if (!stillVisible && filteredEvents[0]) {
      setSelected({ type: 'earthquake', id: filteredEvents[0].id });
    }
  }, [data, filteredEvents, selected, setSelected]);

  useEffect(() => {
    if (!data || !wave.active || !wave.eventId) return;
    const event = data.earthquakes.events.find((item) => item.id === wave.eventId);
    if (!event) return;
    workerRef.current?.postMessage({
      type: 'wave',
      event,
      stations: data.stations.stations,
      elapsedSeconds: wave.elapsedSeconds,
    });
  }, [data, wave.active, wave.elapsedSeconds, wave.eventId]);

  useEffect(() => {
    if (!wave.active) return;
    const id = window.setInterval(() => {
      const state = useObservatoryStore.getState();
      state.setWaveElapsed(
        Math.min(
          950,
          state.wave.elapsedSeconds + 8 * state.playbackSpeed,
        ),
      );
    }, 120);
    return () => window.clearInterval(id);
  }, [wave.active]);

  useEffect(() => {
    if (!data) return;
    if (mode === 'seismic' && selected?.type !== 'earthquake') {
      const event =
        data.earthquakes.events.find((item) => item.id === 'us7000t3m7') ??
        data.earthquakes.events[0];
      if (event) setSelected({ type: 'earthquake', id: event.id });
    }
    if (mode === 'boreholes' && selected?.type !== 'borehole') {
      const borehole = data.boreholes.boreholes[0];
      if (borehole) setSelected({ type: 'borehole', id: borehole.id });
    }
    if (mode === 'field' && selected?.type !== 'fieldSample') {
      const anomaly = data.volume.anomalies[0];
      if (!anomaly) return;
      const value = sampleVolumeAt(
        data.volumeValues,
        data.volume.resolution,
        anomaly.longitude,
        anomaly.latitude,
        anomaly.depthKm,
      );
      setSelected({
        type: 'fieldSample',
        longitude: anomaly.longitude,
        latitude: anomaly.latitude,
        depthKm: anomaly.depthKm,
        value,
      });
    }
  }, [data, mode, selected?.type, setSelected]);

  useEffect(() => {
    if (!playing || !data) return;
    const sampleStart = Date.parse(data.earthquakes.sampleWindow.start);
    const sampleEnd = Date.parse(data.earthquakes.sampleWindow.end);
    const step = timelinePlaybackStep(
      timelineRange,
      sampleStart,
      sampleEnd,
    );
    const id = window.setInterval(() => {
      const state = useObservatoryStore.getState();
      const next = state.currentTime + state.playbackSpeed * step;
      state.setCurrentTime(
        next > sampleEnd
          ? clampTimelineEnd(
              sampleStart,
              timelineRange,
              sampleStart,
              sampleEnd,
            )
          : next,
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [data, playing, timelineRange]);

  useEffect(() => {
    if (!data || transectPoints.length < 2) {
      setTransectProfile(null);
      return;
    }
    workerRef.current?.postMessage({
      type: 'transect',
      points: transectPoints,
      events: data.earthquakes.events,
      boreholes: data.boreholes.boreholes,
      verticalExaggeration,
    });
  }, [data, setTransectProfile, transectPoints, verticalExaggeration]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const state = useObservatoryStore.getState();
      if (!state.boreholeDescent.active || state.selected?.type !== 'borehole' || !data) return;
      const selectedBorehole = state.selected;
      const borehole = data.boreholes.boreholes.find((item) => item.id === selectedBorehole.id);
      if (!borehole) return;
      const next = state.boreholeDescent.depthKm + 0.04 * Math.max(1, state.playbackSpeed);
      state.setBoreholeDepth(next > borehole.maxDepthKm ? 0 : next);
    }, 160);
    return () => window.clearInterval(id);
  }, [data]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [setPlaying]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement) return;
      const modes: RenderMode[] = ['surface', 'xray', 'cutaway', 'exploded', 'seismic', 'boreholes', 'field'];
      if (/^[1-7]$/.test(event.key)) {
        setMode(modes[Number(event.key) - 1]);
      }
      if (event.key === ' ') {
        event.preventDefault();
        setPlaying(!useObservatoryStore.getState().playing);
      }
      const currentSelection = useObservatoryStore.getState().selected;
      if (event.key.toLowerCase() === 'w' && currentSelection?.type === 'earthquake') {
        startWave(currentSelection.id);
      }
      if (event.key.toLowerCase() === 't') setActiveTool('transect');
      if (event.key.toLowerCase() === 'b') setBoreholeDescent(!useObservatoryStore.getState().boreholeDescent.active);
      if (event.key.toLowerCase() === 'r') resetView();
      if (event.key.toLowerCase() === 'f') void toggleFullscreen();
      if (event.key === '?') setAboutOpen(true);
      if (event.key === 'Escape') {
        setAboutOpen(false);
        setActiveTool('select');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetView, setAboutOpen, setActiveTool, setBoreholeDescent, setMode, setPlaying, startWave]);

  if (error) {
    return <SkeletonStage stage={error} />;
  }

  if (!data) {
    return <SkeletonStage stage={stage} />;
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#data-view">
        Skip to descriptive data view
      </a>
      {introComplete && <TopTelemetry filteredCount={filteredEvents.length} />}
      <main className="scene-stage" aria-label="Interactive deep Earth observatory">
        {webgl.supported ? (
          <EarthCutawayStage data={data} filteredEvents={filteredEvents} />
        ) : (
          <FallbackScene data={data} />
        )}
      </main>
      {introComplete && webgl.supported && (
        <>
          <InstrumentRail />
          <LayerPanel />
          <Inspector data={data} filteredEvents={filteredEvents} />
          <Timeline data={data} filteredEvents={filteredEvents} />
          <TransectProfilePanel />
          <MobileDock />
        </>
      )}
      <IntroOverlay />
      <AboutPanel />
      <DataTable data={data} />
      <ExportDialog />
      {introComplete && webgl.supported && <PerformancePanel visiblePoints={filteredEvents.length} />}
      <div className="sr-live" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>
      <section id="data-view" className="descriptive-view" tabIndex={-1}>
        <h2>Descriptive Data View</h2>
        <p>
          USGS catalog snapshot loaded with {data.earthquakes.events.length.toLocaleString('en-US')} events and PB2002 loaded as {data.plates.boundaries.length} semantic boundary runs.
          The {data.boreholes.boreholes.length} boreholes remain deterministic demonstration fixtures. Open Data table for keyboard selection.
        </p>
      </section>
    </div>
  );
}
