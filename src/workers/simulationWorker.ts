/// <reference lib="webworker" />

import type { Borehole, EarthquakeEvent, GeoPoint, SeismicStation } from '../types';
import { buildTransectProfile, buildWaveArrivals } from '../utils/simulation';

type WorkerRequest =
  | {
      type: 'wave';
      event: EarthquakeEvent;
      stations: SeismicStation[];
      elapsedSeconds: number;
    }
  | {
      type: 'transect';
      points: GeoPoint[];
      events: EarthquakeEvent[];
      boreholes: Borehole[];
      verticalExaggeration: number;
    };

self.onmessage = (message: MessageEvent<WorkerRequest>) => {
  const request = message.data;
  if (request.type === 'wave') {
    self.postMessage({
      type: 'wave',
      arrivals: buildWaveArrivals(request.event, request.stations, request.elapsedSeconds),
    });
    return;
  }
  if (request.type === 'transect') {
    self.postMessage({
      type: 'transect',
      profile: buildTransectProfile(request.points, request.events, request.boreholes, request.verticalExaggeration),
    });
  }
};
