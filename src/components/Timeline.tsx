import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type {
  EarthquakeEvent,
  ObservatoryData,
  TimelineRange,
} from '../types';
import { modeLabels } from '../data/layers';
import { useObservatoryStore } from '../store/observatoryStore';
import { depthColor } from '../utils/filtering';
import {
  clampTimelineEnd,
  formatTimelineTick,
  formatUtc,
  getTimelineWindow,
  sampleTimelineEvents,
} from '../utils/timeline';
import { Icon } from './Icon';

const ranges: Array<{ id: TimelineRange; label: string }> = [
  { id: '1h', label: '1H' },
  { id: '6h', label: '6H' },
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '1y', label: '1Y' },
  { id: 'full', label: 'ALL' },
];

const PLOT_LEFT = 43;
const PLOT_RIGHT = 1196;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const PLOT_TOP = 4;
const PLOT_BASELINE = 136;

interface DragState {
  pointerId: number;
  startX: number;
  startTime: number;
  moved: boolean;
}

export function Timeline({
  data,
  filteredEvents,
}: {
  data: ObservatoryData;
  filteredEvents: EarthquakeEvent[];
}) {
  const timelineRange = useObservatoryStore((state) => state.timelineRange);
  const setTimelineRange = useObservatoryStore(
    (state) => state.setTimelineRange,
  );
  const currentTime = useObservatoryStore((state) => state.currentTime);
  const setCurrentTime = useObservatoryStore((state) => state.setCurrentTime);
  const playing = useObservatoryStore((state) => state.playing);
  const setPlaying = useObservatoryStore((state) => state.setPlaying);
  const minMagnitude = useObservatoryStore((state) => state.minMagnitude);
  const setMinMagnitude = useObservatoryStore(
    (state) => state.setMinMagnitude,
  );
  const depthRange = useObservatoryStore((state) => state.depthRange);
  const setDepthRange = useObservatoryStore((state) => state.setDepthRange);
  const selected = useObservatoryStore((state) => state.selected);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const setCameraPreset = useObservatoryStore(
    (state) => state.setCameraPreset,
  );
  const mode = useObservatoryStore((state) => state.mode);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<DragState | null>(null);

  const sampleStart = Date.parse(data.earthquakes.sampleWindow.start);
  const sampleEnd = Date.parse(data.earthquakes.sampleWindow.end);
  const timelineWindow = getTimelineWindow(
    timelineRange,
    currentTime,
    sampleStart,
    sampleEnd,
  );
  const selectedEvent =
    selected?.type === 'earthquake'
      ? data.earthquakes.events.find((event) => event.id === selected.id)
      : undefined;
  const visibleEvents = useMemo(
    () =>
      sampleTimelineEvents(
        filteredEvents,
        520,
        selectedEvent?.id,
      ),
    [filteredEvents, selectedEvent?.id],
  );
  const timeTicks = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const ratio = index / 6;
        const timestamp =
          timelineWindow.start + ratio * timelineWindow.duration;
        return {
          timestamp,
          x: PLOT_LEFT + ratio * PLOT_WIDTH,
          label: formatTimelineTick(timestamp, timelineWindow.duration),
        };
      }),
    [
      timelineWindow.duration,
      timelineWindow.start,
    ],
  );
  const navigatorMinimum =
    timelineRange === 'full'
      ? sampleStart
      : Math.min(sampleEnd, sampleStart + timelineWindow.duration);
  const navigatorValue =
    timelineRange === 'full'
      ? sampleEnd
      : clampTimelineEnd(
          currentTime,
          timelineRange,
          sampleStart,
          sampleEnd,
        );
  const navigatorProgress =
    sampleEnd === navigatorMinimum
      ? 1
      : (navigatorValue - navigatorMinimum) /
        (sampleEnd - navigatorMinimum);
  const displayStride = Math.max(
    1,
    Math.ceil(filteredEvents.length / Math.max(1, visibleEvents.length)),
  );

  const setRange = (range: TimelineRange) => {
    setTimelineRange(range);
    setCurrentTime(
      range === 'full'
        ? sampleEnd
        : clampTimelineEnd(
            currentTime,
            range,
            sampleStart,
            sampleEnd,
          ),
    );
  };

  const shiftTimeline = (direction: -1 | 1) => {
    if (timelineRange === 'full') return;
    setCurrentTime(
      clampTimelineEnd(
        navigatorValue + direction * timelineWindow.duration * 0.5,
        timelineRange,
        sampleStart,
        sampleEnd,
      ),
    );
  };

  const beginPan = (event: PointerEvent<SVGSVGElement>) => {
    if (timelineRange === 'full' || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startTime: navigatorValue,
      moved: false,
    };
    setDragging(true);
  };

  const updatePan = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const deltaX = drag.startX - event.clientX;
    if (Math.abs(deltaX) > 3) drag.moved = true;
    setCurrentTime(
      clampTimelineEnd(
        Math.round(
          (
            drag.startTime +
            (deltaX / Math.max(1, rect.width)) *
              timelineWindow.duration
          ) /
            1000,
        ) * 1000,
        timelineRange,
        sampleStart,
        sampleEnd,
      ),
    );
  };

  const finishPan = (event: PointerEvent<SVGSVGElement>) => {
    if (dragState.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragState.current = null;
    setDragging(false);
  };

  return (
    <section
      className="timeline"
      aria-label="Seismic timeline"
      data-visible-events={filteredEvents.length}
      data-displayed-events={visibleEvents.length}
      data-window-start={new Date(timelineWindow.start).toISOString()}
      data-window-end={new Date(timelineWindow.end).toISOString()}
    >
      <div className="timeline-toolbar">
        <div className="timeline-title">
          <span>Seismic Timeline</span>
          <button
            className="timeline-source-trigger"
            aria-label="Show timeline data provenance"
            aria-expanded={sourceOpen}
            onClick={() => setSourceOpen((open) => !open)}
          >
            <Icon name="info" />
            USGS ComCat
          </button>
          <strong>{modeLabels[mode]}</strong>
        </div>
        <div className="timeline-playback">
          <button
            className="icon-button"
            aria-label="Earlier timeline window"
            title="Earlier window"
            disabled={timelineRange === 'full'}
            onClick={() => shiftTimeline(-1)}
          >
            <Icon name="previous" />
          </button>
          <button
            className="icon-button timeline-play"
            onClick={() => setPlaying(!playing)}
            aria-label={playing ? 'Pause timeline' : 'Play timeline'}
          >
            <Icon name={playing ? 'pause' : 'play'} />
          </button>
          <button
            className="icon-button"
            aria-label="Later timeline window"
            title="Later window"
            disabled={
              timelineRange === 'full' || navigatorValue >= sampleEnd
            }
            onClick={() => shiftTimeline(1)}
          >
            <Icon name="next" />
          </button>
        </div>
        <select
          className="timeline-range-select"
          aria-label="Timeline range selector"
          value={timelineRange}
          onChange={(event) =>
            setRange(event.currentTarget.value as TimelineRange)
          }
        >
          {ranges.map((range) => (
            <option key={range.id} value={range.id}>
              {range.label}
            </option>
          ))}
        </select>
        <div className="segmented range" aria-label="Timeline range">
          {ranges.map((range) => (
            <button
              key={range.id}
              className={timelineRange === range.id ? 'active' : ''}
              onClick={() => setRange(range.id)}
            >
              {range.label}
            </button>
          ))}
        </div>
        <label className="timeline-inline-filter magnitude-filter">
          <span>Magnitude</span>
          <b>≥</b>
          <input
            aria-label="Magnitude Filter ≥"
            type="number"
            min="2"
            max="8"
            step="0.1"
            value={minMagnitude}
            onChange={(event) =>
              setMinMagnitude(Number(event.currentTarget.value))
            }
          />
        </label>
        <label className="timeline-inline-filter depth-filter">
          <span>Depth (km)</span>
          <b>0</b>
          <input
            aria-label={`Depth Filter (km) 0 ${depthRange[1].toFixed(0)}`}
            type="range"
            min="10"
            max="700"
            step="10"
            value={depthRange[1]}
            onChange={(event) =>
              setDepthRange([0, Number(event.currentTarget.value)])
            }
          />
          <b>{depthRange[1].toFixed(0)}</b>
        </label>
        <div className="depth-legend" aria-label="Earthquake depth legend">
          <span><i className="legend-shallow" />0-70 km</span>
          <span><i className="legend-mid" />70-300 km</span>
          <span><i className="legend-deep" />300-700 km</span>
        </div>
      </div>

      {sourceOpen ? (
        <div className="timeline-source-popover" role="dialog" aria-label="Timeline data provenance">
          <div className="timeline-source-heading">
            <div>
              <span>Data Provenance</span>
              <strong>USGS ComCat / FDSN Event</strong>
            </div>
            <button
              className="icon-button"
              aria-label="Close timeline data provenance"
              onClick={() => setSourceOpen(false)}
            >
              <Icon name="info" />
            </button>
          </div>
          <dl>
            <div><dt>Status</dt><dd>Observational catalog snapshot</dd></div>
            <div><dt>Query</dt><dd>Earthquakes, M ≥ {data.earthquakes.metadata.minimumMagnitude}</dd></div>
            <div><dt>Window</dt><dd>{formatUtc(sampleStart)} to {formatUtc(sampleEnd)}</dd></div>
            <div><dt>Records</dt><dd>{data.earthquakes.metadata.sourceEventCount.toLocaleString('en-US')} catalog / {filteredEvents.length.toLocaleString('en-US')} filtered / {visibleEvents.length.toLocaleString('en-US')} rendered</dd></div>
            <div><dt>Accessed</dt><dd>{data.earthquakes.metadata.accessedAt}</dd></div>
            <div><dt>Association</dt><dd>Nearest PB2002 step is derived context, not causality</dd></div>
          </dl>
          <p>{data.earthquakes.metadata.positionalPrecision} {data.earthquakes.metadata.interpretiveUncertainty}</p>
          <a href={data.earthquakes.metadata.sourceUrl} target="_blank" rel="noreferrer">
            Open FDSN Event endpoint
          </a>
        </div>
      ) : null}

      <div className="timeline-main">
        <div className="timeline-chart-wrap">
          <div className="timeline-window-readout">
            <span>{formatUtc(timelineWindow.start)}</span>
            <strong>{filteredEvents.length.toLocaleString('en-US')} events</strong>
            <span>{formatUtc(timelineWindow.end)}</span>
          </div>
          <svg
            className={dragging ? 'histogram is-dragging' : 'histogram'}
            viewBox="0 0 1200 158"
            role="img"
            aria-label={`Interactive magnitude and depth plot from USGS ComCat, ${formatUtc(timelineWindow.start)} to ${formatUtc(timelineWindow.end)}`}
            onPointerDown={beginPan}
            onPointerMove={updatePan}
            onPointerUp={finishPan}
            onPointerCancel={finishPan}
          >
            {[1, 3, 5, 7, 9].map((magnitude) => {
              const y =
                PLOT_BASELINE -
                (magnitude / 9) * (PLOT_BASELINE - PLOT_TOP);
              return (
                <g key={magnitude}>
                  <line
                    x1={PLOT_LEFT}
                    x2={PLOT_RIGHT}
                    y1={y}
                    y2={y}
                    className="timeline-grid-line"
                  />
                  <text x="24" y={y + 4}>{magnitude}</text>
                </g>
              );
            })}
            <text
              x="10"
              y="83"
              transform="rotate(-90 10 83)"
              className="magnitude-axis-label"
            >
              Magnitude
            </text>
            {visibleEvents.map((event) => {
              const timestamp = Date.parse(event.timestamp);
              const ratio =
                (timestamp - timelineWindow.start) /
                Math.max(1, timelineWindow.duration);
              const x = PLOT_LEFT + ratio * PLOT_WIDTH;
              const y =
                PLOT_BASELINE -
                (event.magnitude / 9) *
                  (PLOT_BASELINE - PLOT_TOP);
              const selectedPoint = event.id === selectedEvent?.id;
              const eventColor = depthColor(event.depthKm);
              return (
                <g
                  key={event.id}
                  className="timeline-event"
                  data-event-id={event.id}
                  onPointerDown={(pointerEvent) =>
                    pointerEvent.stopPropagation()
                  }
                  onClick={() =>
                    setSelected({ type: 'earthquake', id: event.id })
                  }
                >
                  <title>
                    {event.id} | {event.timestamp} | {event.locationName} | {event.magnitudeType.toUpperCase()} {event.magnitude.toFixed(1)} | {event.depthKm.toFixed(1)} km
                  </title>
                  <line
                    x1={x}
                    x2={x}
                    y1={PLOT_BASELINE}
                    y2={y}
                    stroke={eventColor}
                    strokeWidth={selectedPoint ? 2 : 0.9}
                    opacity={selectedPoint ? 1 : 0.74}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={
                      selectedPoint
                        ? 5.2
                        : Math.max(1.45, event.magnitude * 0.4)
                    }
                    fill={selectedPoint ? '#071013' : 'none'}
                    stroke={eventColor}
                    strokeWidth={selectedPoint ? 2.2 : 1}
                  />
                  {selectedPoint ? (
                    <circle
                      cx={x}
                      cy={y}
                      r="8"
                      fill="none"
                      stroke="#E7E2D8"
                      strokeWidth="1"
                    />
                  ) : null}
                </g>
              );
            })}
            <line
              x1={PLOT_RIGHT}
              x2={PLOT_RIGHT}
              y1={PLOT_TOP}
              y2={PLOT_BASELINE + 7}
              className="timeline-cursor"
            />
            {timeTicks.map((tick, index) => (
              <text
                key={tick.timestamp}
                x={tick.x}
                y="153"
                textAnchor={
                  index === 0
                    ? 'start'
                    : index === timeTicks.length - 1
                      ? 'end'
                      : 'middle'
                }
              >
                {tick.label}
              </text>
            ))}
          </svg>
          <div className="timeline-navigator">
            <span>{formatTimelineTick(sampleStart, sampleEnd - sampleStart)}</span>
            <input
              aria-label="Timeline window end"
              aria-valuetext={formatUtc(navigatorValue, true)}
              type="range"
              min={navigatorMinimum}
              max={sampleEnd}
              step={1000}
              value={navigatorValue}
              disabled={timelineRange === 'full'}
              style={{
                '--timeline-progress': `${navigatorProgress * 100}%`,
              } as React.CSSProperties}
              onChange={(event) =>
                setCurrentTime(Number(event.currentTarget.value))
              }
            />
            <output>{formatUtc(navigatorValue)}</output>
            <span>{formatTimelineTick(sampleEnd, sampleEnd - sampleStart)}</span>
          </div>
          <span className="timeline-sampling-note">
            {displayStride > 1
              ? `Rendering up to 1 representative per ${displayStride} filtered records`
              : 'Rendering every filtered record'}
          </span>
        </div>
        <SelectedEventStrip
          event={selectedEvent}
          onFocus={() => setCameraPreset('earthquake')}
        />
      </div>
    </section>
  );
}

function SelectedEventStrip({
  event,
  onFocus,
}: {
  event?: EarthquakeEvent;
  onFocus: () => void;
}) {
  if (!event) {
    return (
      <aside className="selected-event-strip">
        <span>Selected Event</span>
        <p>No event selected</p>
      </aside>
    );
  }
  const stationCount = event.quality.stationCount ?? 'N/A';
  const rms =
    event.quality.rmsSeconds === null
      ? 'N/A'
      : `${event.quality.rmsSeconds.toFixed(2)} s`;
  return (
    <aside className="selected-event-strip">
      <div className="selected-event-head">
        <span>Selected Event</span>
        <em>{event.catalogStatus}</em>
      </div>
      <strong>
        {event.id} · {event.magnitudeType.toUpperCase()} {event.magnitude.toFixed(1)}
      </strong>
      <p className="selected-event-place" title={event.locationName}>
        {event.locationName}
      </p>
      <dl>
        <div><dt>Origin</dt><dd>{formatUtc(Date.parse(event.timestamp), true)}</dd></div>
        <div><dt>Depth</dt><dd>{event.depthKm.toFixed(2)} km</dd></div>
        <div><dt>Quality</dt><dd>n={stationCount} · RMS {rms}</dd></div>
        <div><dt>Nearest PB</dt><dd>{event.plateBoundaryDistanceKm.toFixed(1)} km, derived</dd></div>
      </dl>
      <div className="selected-event-actions">
        <a href={event.sourceUrl} target="_blank" rel="noreferrer">
          USGS record
        </a>
        <button onClick={onFocus}>
          <Icon name="target" />
          Focus
        </button>
      </div>
    </aside>
  );
}
