import { create } from 'zustand';
import type {
  ActiveTool,
  CameraPreset,
  GeoPoint,
  InspectorTab,
  LayerSetting,
  MechanismFilter,
  QualityMode,
  RenderMode,
  SelectedObject,
  StationArrival,
  TimelineRange,
  TransectProfile,
} from '../types';
import { layers } from '../data/layers';
import { haversineKm } from '../utils/coordinates';
import { parseUrlState, serializeUrlState } from '../utils/urlState';

interface ObservatoryState {
  introComplete: boolean;
  mode: RenderMode;
  cameraPreset: CameraPreset;
  cameraRevision: number;
  quality: QualityMode;
  displayScale: 'physical' | 'exaggerated';
  activeTool: ActiveTool;
  selected: SelectedObject;
  inspectorTab: InspectorTab;
  layerSettings: Record<string, LayerSetting>;
  observationOpacity: Record<string, number>;
  globalOpacity: number;
  minMagnitude: number;
  depthRange: [number, number];
  timelineRange: TimelineRange;
  currentTime: number;
  playing: boolean;
  playbackSpeed: number;
  mechanism: MechanismFilter;
  selectedPlate: string;
  wave: {
    active: boolean;
    eventId: string | null;
    elapsedSeconds: number;
    arrivals: StationArrival[];
  };
  transectPoints: GeoPoint[];
  transectCursor: GeoPoint | null;
  measurementPoints: GeoPoint[];
  transectProfile: TransectProfile | null;
  verticalExaggeration: number;
  boreholeDescent: {
    active: boolean;
    depthKm: number;
  };
  volume: {
    threshold: number;
    opacity: number;
    transferFunction: string;
    sliceAxis: 'radial' | 'x' | 'y' | 'z';
    reduced: boolean;
    maxDepthKm: number;
  };
  cutaway: {
    angle: number;
    depthKm: number;
  };
  debugOpen: boolean;
  aboutOpen: boolean;
  dataTableOpen: boolean;
  exportOpen: boolean;
  liveMessage: string;
  renderer: string;
  telemetry: {
    fps: number;
    frameMs: number;
    memoryMb: number | null;
    estimatedVramMb: number;
    frameHistory: number[];
    cameraLatitude: number;
    cameraLongitude: number;
    cameraAltitudeKm: number;
  };
  setIntroComplete: (value: boolean) => void;
  setMode: (mode: RenderMode) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setQuality: (quality: QualityMode) => void;
  setDisplayScale: (scale: 'physical' | 'exaggerated') => void;
  setActiveTool: (tool: ActiveTool) => void;
  setSelected: (selected: SelectedObject) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setLayerSetting: (layerId: string, setting: Partial<LayerSetting>) => void;
  setObservationOpacity: (layerId: string, opacity: number) => void;
  setGlobalOpacity: (opacity: number) => void;
  isolateLayer: (layerId: string) => void;
  setMinMagnitude: (value: number) => void;
  setDepthRange: (range: [number, number]) => void;
  setTimelineRange: (range: TimelineRange) => void;
  setCurrentTime: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setMechanism: (mechanism: MechanismFilter) => void;
  setSelectedPlate: (plateId: string) => void;
  startWave: (eventId: string) => void;
  stopWave: () => void;
  setWaveElapsed: (elapsed: number) => void;
  setWaveArrivals: (arrivals: StationArrival[]) => void;
  addTransectPoint: (point: GeoPoint) => void;
  addMeasurementPoint: (point: GeoPoint) => void;
  clearTransect: () => void;
  setTransectProfile: (profile: TransectProfile | null) => void;
  setTransectCursor: (point: GeoPoint | null) => void;
  setVerticalExaggeration: (value: number) => void;
  setBoreholeDescent: (active: boolean) => void;
  setBoreholeDepth: (depthKm: number) => void;
  setVolume: (value: Partial<ObservatoryState['volume']>) => void;
  setCutaway: (value: Partial<ObservatoryState['cutaway']>) => void;
  setDebugOpen: (value: boolean) => void;
  setAboutOpen: (value: boolean) => void;
  setDataTableOpen: (value: boolean) => void;
  setExportOpen: (value: boolean) => void;
  setRenderer: (renderer: string) => void;
  setTelemetry: (
    telemetry: Partial<ObservatoryState['telemetry']>,
  ) => void;
  resetView: () => void;
  resetAll: () => void;
  saveToUrl: () => void;
}

const defaultLayerOpacity: Record<string, number> = {
  surface: 1,
  clouds: 0.74,
  atmosphere: 0.78,
  'upper-mantle': 0.8,
  'transition-zone': 0.7,
  'lower-mantle': 0.8,
  'outer-core': 0.9,
  'inner-core': 1,
};

const defaultLayerSettings = Object.fromEntries(
  layers.map((layer) => [
    layer.id,
    {
      visible: true,
      opacity: defaultLayerOpacity[layer.id] ?? 0.72,
      isolated: false,
      xray: false,
    },
  ]),
) as Record<string, LayerSetting>;

const defaultObservationOpacity: Record<string, number> = {
  plates: 1,
  stations: 1,
  events: 1,
  boreholes: 1,
  'p-wave': 1,
  's-wave': 1,
};

const urlState = typeof window === 'undefined' ? {} : parseUrlState(window.location.hash);
const now = Date.parse('2026-07-28T01:42:31.000Z');
const cameraPresetByMode: Record<RenderMode, CameraPreset> = {
  surface: 'overview',
  xray: 'observatory',
  cutaway: 'cutaway',
  exploded: 'exploded',
  seismic: 'cutaway',
  boreholes: 'borehole',
  field: 'cutaway',
};

function loadLocalState() {
  if (typeof localStorage === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem('lithosphere-state') ?? '{}') as Partial<ObservatoryState>;
  } catch {
    return {};
  }
}

const persisted = loadLocalState();
const automatedQuality = typeof navigator !== 'undefined' && navigator.webdriver ? 'low' : 'balanced';
const introSeen = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('lithosphere-intro') === 'complete';

function persist(state: Pick<ObservatoryState, 'mode' | 'quality' | 'timelineRange' | 'minMagnitude'>) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(
    'lithosphere-state',
    JSON.stringify({
      mode: state.mode,
      quality: state.quality,
      timelineRange: state.timelineRange,
      minMagnitude: state.minMagnitude,
    }),
  );
}

export const useObservatoryStore = create<ObservatoryState>((set, get) => ({
  introComplete: introSeen,
  mode: urlState.mode ?? 'cutaway',
  cameraPreset: cameraPresetByMode[urlState.mode ?? 'cutaway'],
  cameraRevision: 0,
  quality:
    persisted.quality === 'auto'
      ? 'balanced'
      : persisted.quality ?? automatedQuality,
  displayScale: 'exaggerated',
  activeTool: 'select',
  selected: urlState.selected ? { type: 'earthquake', id: urlState.selected } : null,
  inspectorTab: 'overview',
  layerSettings: defaultLayerSettings,
  observationOpacity: { ...defaultObservationOpacity },
  globalOpacity: 0.95,
  minMagnitude: urlState.magnitude ?? 4,
  depthRange: [0, 700],
  timelineRange: urlState.range ?? persisted.timelineRange ?? '24h',
  currentTime: now,
  playing: false,
  playbackSpeed: 1,
  mechanism: 'all',
  selectedPlate: 'all',
  wave: {
    active: false,
    eventId: null,
    elapsedSeconds: 0,
    arrivals: [],
  },
  transectPoints: [],
  transectCursor: null,
  measurementPoints: [],
  transectProfile: null,
  verticalExaggeration: 3,
  boreholeDescent: {
    active: false,
    depthKm: 0,
  },
  volume: {
    threshold: 120,
    opacity: 0.58,
    transferFunction: 'magma',
    sliceAxis: 'radial',
    reduced: false,
    maxDepthKm: 2900,
  },
  cutaway: {
    angle: 42,
    depthKm: 660,
  },
  debugOpen: false,
  aboutOpen: false,
  dataTableOpen: false,
  exportOpen: false,
  liveMessage: 'Observatory ready.',
  renderer: 'WebGL2',
  telemetry: {
    fps: 0,
    frameMs: 0,
    memoryMb: null,
    estimatedVramMb: 0,
    frameHistory: [],
    cameraLatitude: 0,
    cameraLongitude: 0,
    cameraAltitudeKm: 0,
  },
  setIntroComplete: (value) => {
    if (typeof sessionStorage !== 'undefined') {
      if (value) sessionStorage.setItem('lithosphere-intro', 'complete');
      else sessionStorage.removeItem('lithosphere-intro');
    }
    set({ introComplete: value, liveMessage: value ? 'Instrument interface revealed.' : 'Intro shown.' });
  },
  setMode: (mode) => {
    set((state) => ({
      mode,
      cameraPreset: cameraPresetByMode[mode],
      cameraRevision: state.cameraRevision + 1,
      wave:
        mode === 'seismic' || mode === 'cutaway'
          ? state.wave
          : { ...state.wave, active: false },
      liveMessage: `${mode} mode active.`,
    }));
    persist(get());
  },
  setCameraPreset: (cameraPreset) => set((state) => ({ cameraPreset, cameraRevision: state.cameraRevision + 1 })),
  setQuality: (quality) => {
    set({ quality, liveMessage: `Quality set to ${quality}.` });
    persist(get());
  },
  setDisplayScale: (displayScale) =>
    set({
      displayScale,
      liveMessage:
        displayScale === 'physical'
          ? 'Physical layer scale active.'
          : 'Exaggerated crust display active.',
    }),
  setActiveTool: (activeTool) => set({ activeTool, liveMessage: `${activeTool} tool active.` }),
  setSelected: (selected) => set({ selected, inspectorTab: 'overview', liveMessage: selected ? `${selected.type} selected.` : 'Selection cleared.' }),
  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  setLayerSetting: (layerId, setting) =>
    set((state) => ({
      layerSettings: {
        ...state.layerSettings,
        [layerId]: { ...state.layerSettings[layerId], ...setting },
      },
    })),
  setObservationOpacity: (layerId, opacity) =>
    set((state) => ({
      observationOpacity: {
        ...state.observationOpacity,
        [layerId]: opacity,
      },
    })),
  setGlobalOpacity: (globalOpacity) => set({ globalOpacity }),
  isolateLayer: (layerId) =>
    set((state) => {
      const next = { ...state.layerSettings };
      const shouldIsolate = !state.layerSettings[layerId].isolated;
      for (const id of Object.keys(next)) {
        next[id] = {
          ...next[id],
          visible: shouldIsolate ? id === layerId || id === 'atmosphere' : true,
          isolated: shouldIsolate ? id === layerId : false,
        };
      }
      return { layerSettings: next, liveMessage: shouldIsolate ? `${layerId} isolated.` : 'All layers restored.' };
    }),
  setMinMagnitude: (minMagnitude) => {
    set({ minMagnitude });
    persist(get());
  },
  setDepthRange: (depthRange) => set({ depthRange }),
  setTimelineRange: (timelineRange) => {
    set({ timelineRange });
    persist(get());
  },
  setCurrentTime: (currentTime) => set({ currentTime }),
  setPlaying: (playing) => set({ playing, liveMessage: playing ? 'Timeline playback started.' : 'Timeline paused.' }),
  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),
  setMechanism: (mechanism) => set({ mechanism }),
  setSelectedPlate: (selectedPlate) => set({ selectedPlate }),
  startWave: (eventId) =>
    set((state) => ({
      wave: { active: true, eventId, elapsedSeconds: 0, arrivals: [] },
      mode: 'seismic',
      cameraPreset: 'cutaway',
      cameraRevision: state.cameraRevision + 1,
      liveMessage: 'Wave propagation started.',
    })),
  stopWave: () => set((state) => ({ wave: { ...state.wave, active: false, elapsedSeconds: 0 }, liveMessage: 'Wave propagation stopped.' })),
  setWaveElapsed: (elapsedSeconds) => set((state) => ({ wave: { ...state.wave, elapsedSeconds } })),
  setWaveArrivals: (arrivals) => set((state) => ({ wave: { ...state.wave, arrivals } })),
  addTransectPoint: (point) => set((state) => ({ transectPoints: [...state.transectPoints, point], mode: 'cutaway', activeTool: 'transect', liveMessage: `Transect point ${state.transectPoints.length + 1} added.` })),
  addMeasurementPoint: (point) =>
    set((state) => {
      const measurementPoints =
        state.measurementPoints.length >= 2
          ? [point]
          : [...state.measurementPoints, point];
      if (measurementPoints.length < 2) {
        return {
          measurementPoints,
          selected: null,
          liveMessage: 'Measurement origin placed.',
        };
      }
      const [start, end] = measurementPoints;
      const distanceKm = haversineKm(start, end);
      return {
        measurementPoints,
        selected: { type: 'measurement', start, end, distanceKm },
        inspectorTab: 'overview',
        liveMessage: `Great-circle distance ${distanceKm.toFixed(0)} kilometers.`,
      };
    }),
  clearTransect: () =>
    set({
      transectPoints: [],
      transectProfile: null,
      transectCursor: null,
      activeTool: 'select',
      liveMessage: 'Transect reset.',
    }),
  setTransectProfile: (transectProfile) => set({ transectProfile, cameraPreset: transectProfile ? 'transect' : get().cameraPreset }),
  setTransectCursor: (transectCursor) => set({ transectCursor }),
  setVerticalExaggeration: (verticalExaggeration) => set({ verticalExaggeration }),
  setBoreholeDescent: (active) => set((state) => ({ boreholeDescent: { ...state.boreholeDescent, active }, mode: active ? 'boreholes' : state.mode, liveMessage: active ? 'Borehole descent active.' : 'Borehole descent paused.' })),
  setBoreholeDepth: (depthKm) => set((state) => ({ boreholeDescent: { ...state.boreholeDescent, depthKm } })),
  setVolume: (value) => set((state) => ({ volume: { ...state.volume, ...value } })),
  setCutaway: (value) => set((state) => ({ cutaway: { ...state.cutaway, ...value } })),
  setDebugOpen: (debugOpen) => set({ debugOpen }),
  setAboutOpen: (aboutOpen) => set({ aboutOpen }),
  setDataTableOpen: (dataTableOpen) => set({ dataTableOpen }),
  setExportOpen: (exportOpen) => set({ exportOpen }),
  setRenderer: (renderer) => set({ renderer }),
  setTelemetry: (telemetry) =>
    set((state) => ({ telemetry: { ...state.telemetry, ...telemetry } })),
  resetView: () =>
    set((state) => ({
      mode: 'cutaway',
      cameraPreset: 'cutaway',
      cameraRevision: state.cameraRevision + 1,
      activeTool: 'select',
      measurementPoints: [],
      transectCursor: null,
      playing: false,
      wave: { active: false, eventId: null, elapsedSeconds: 0, arrivals: [] },
      cutaway: { angle: 42, depthKm: 660 },
      liveMessage: 'View reset.',
    })),
  resetAll: () => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem('lithosphere-state');
    if (typeof window !== 'undefined') window.history.replaceState(null, '', window.location.pathname);
    set({
      introComplete: false,
      mode: 'cutaway',
      cameraPreset: 'cutaway',
      cameraRevision: 0,
      quality: 'balanced',
      displayScale: 'exaggerated',
      activeTool: 'select',
      selected: null,
      inspectorTab: 'overview',
      layerSettings: defaultLayerSettings,
      observationOpacity: { ...defaultObservationOpacity },
      globalOpacity: 0.95,
      minMagnitude: 4,
      depthRange: [0, 700],
      timelineRange: '24h',
      currentTime: now,
      playing: false,
      playbackSpeed: 1,
      mechanism: 'all',
      selectedPlate: 'all',
      wave: { active: false, eventId: null, elapsedSeconds: 0, arrivals: [] },
      transectPoints: [],
      transectCursor: null,
      measurementPoints: [],
      transectProfile: null,
      verticalExaggeration: 3,
      boreholeDescent: { active: false, depthKm: 0 },
      volume: {
        threshold: 120,
        opacity: 0.58,
        transferFunction: 'magma',
        sliceAxis: 'radial',
        reduced: false,
        maxDepthKm: 2900,
      },
      debugOpen: false,
      aboutOpen: false,
      dataTableOpen: false,
      exportOpen: false,
      telemetry: {
        fps: 0,
        frameMs: 0,
        memoryMb: null,
        estimatedVramMb: 0,
        frameHistory: [],
        cameraLatitude: 0,
        cameraLongitude: 0,
        cameraAltitudeKm: 0,
      },
      liveMessage: 'All local state reset.',
    });
  },
  saveToUrl: () => {
    const state = get();
    const hash = serializeUrlState({
      mode: state.mode,
      range: state.timelineRange,
      magnitude: state.minMagnitude,
      selected: state.selected?.type === 'earthquake' ? state.selected.id : undefined,
    });
    if (typeof window !== 'undefined') window.history.replaceState(null, '', hash);
    set({ liveMessage: 'Current state saved to URL.' });
  },
}));
