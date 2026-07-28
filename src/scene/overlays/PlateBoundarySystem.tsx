import { Line } from '@react-three/drei';
import { ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { BoundaryType, GeoPoint, PlateBoundary, RenderMode } from '../../types';
import { useObservatoryStore } from '../../store/observatoryStore';
import {
  haversineKm,
  interpolateGreatCircle,
  lonLatToSurfaceArray,
} from '../../utils/coordinates';
import { cutDirectionFromAngle, isCutawayMode } from '../earthEngine';

const DISPLAY_RADIUS = 1.0022;
const DEFAULT_RESAMPLING_KM = 28;

const STYLE: Record<
  BoundaryType,
  { color: string; width: number; opacity: number; dashed: boolean }
> = {
  convergent: {
    color: '#F15D52',
    width: 1.22,
    opacity: 0.94,
    dashed: false,
  },
  divergent: {
    color: '#55D7DD',
    width: 1.1,
    opacity: 0.9,
    dashed: false,
  },
  transform: {
    color: '#E0B44D',
    width: 0.94,
    opacity: 0.84,
    dashed: false,
  },
  uncertain: {
    color: '#A8B1B0',
    width: 0.82,
    opacity: 0.58,
    dashed: true,
  },
};

interface SegmentBatch {
  type: BoundaryType;
  positions: number[];
  boundaryIds: string[];
}

export function PlateBoundarySystem({
  boundaries,
  renderResamplingKm = DEFAULT_RESAMPLING_KM,
}: {
  boundaries: PlateBoundary[];
  renderResamplingKm?: number;
}) {
  const selected = useObservatoryStore((state) => state.selected);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const opacity = useObservatoryStore(
    (state) => state.observationOpacity.plates * state.globalOpacity,
  );
  const mode = useObservatoryStore((state) => state.mode);
  const cutaway = useObservatoryStore((state) => state.cutaway);
  const quality = useObservatoryStore((state) => state.quality);
  const cutDirection = useMemo(
    () => cutDirectionFromAngle(cutaway.angle),
    [cutaway.angle],
  );
  const modeOpacity =
    mode === 'seismic' || mode === 'boreholes' || mode === 'field'
      ? 0.58
      : isCutawayMode(mode)
        ? 0.78
        : 1;
  const batches = useMemo(
    () =>
      createSegmentBatches(
        boundaries,
        mode,
        cutDirection,
        renderResamplingKm,
      ),
    [boundaries, cutDirection, mode, renderResamplingKm],
  );
  const selectedBoundary =
    selected?.type === 'boundary'
      ? boundaries.find((boundary) => boundary.id === selected.id)
      : undefined;
  const selectedPath = useMemo(
    () =>
      selectedBoundary
        ? resamplePath(selectedBoundary.points, renderResamplingKm).map((point) =>
            lonLatToSurfaceArray(point, DISPLAY_RADIUS + 0.0005),
          )
        : [],
    [renderResamplingKm, selectedBoundary],
  );

  if (opacity <= 0.01 || mode === 'exploded') return null;

  return (
    <group name="PB2002PlateBoundaries" renderOrder={24}>
      {batches.map((batch) => (
        <BoundaryBatch
          key={batch.type}
          batch={batch}
          opacity={opacity * modeOpacity}
          quality={quality}
          onBoundary={(id) => setSelected({ type: 'boundary', id })}
        />
      ))}
      {selectedBoundary && selectedPath.length > 1 ? (
        <Line
          points={selectedPath}
          color="#F2F4EC"
          lineWidth={2.25}
          transparent
          opacity={0.96}
          depthTest
          depthWrite={false}
          renderOrder={26}
        />
      ) : null}
    </group>
  );
}

function BoundaryBatch({
  batch,
  opacity,
  quality,
  onBoundary,
}: {
  batch: SegmentBatch;
  opacity: number;
  quality: string;
  onBoundary: (id: string) => void;
}) {
  const size = useThree((state) => state.size);
  const style = STYLE[batch.type];
  const widthMultiplier = quality === 'high' ? 1.08 : quality === 'low' ? 0.9 : 1;
  const { geometry, material, line } = useMemo(() => {
    const nextGeometry = new LineSegmentsGeometry();
    nextGeometry.setPositions(batch.positions);
    nextGeometry.computeBoundingBox();
    nextGeometry.computeBoundingSphere();
    const nextMaterial = new LineMaterial({
      color: style.color,
      linewidth: style.width * widthMultiplier,
      worldUnits: false,
      transparent: true,
      opacity: opacity * style.opacity,
      depthTest: true,
      depthWrite: false,
      dashed: style.dashed,
      dashSize: 0.012,
      gapSize: 0.009,
      toneMapped: false,
    });
    nextMaterial.alphaToCoverage = true;
    nextMaterial.resolution.set(size.width, size.height);
    const nextLine = new LineSegments2(nextGeometry, nextMaterial);
    nextLine.name = `PB2002:${batch.type}`;
    nextLine.renderOrder = 24;
    nextLine.frustumCulled = false;
    if (style.dashed) nextLine.computeLineDistances();
    return {
      geometry: nextGeometry,
      material: nextMaterial,
      line: nextLine,
    };
  }, [
    batch.positions,
    batch.type,
    opacity,
    size.height,
    size.width,
    style.color,
    style.dashed,
    style.opacity,
    style.width,
    widthMultiplier,
  ]);

  useEffect(() => {
    material.resolution.set(size.width, size.height);
  }, [material, size.height, size.width]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return (
    <primitive
      object={line}
      onPointerDown={(event: ThreeEvent<PointerEvent>) => {
        const segmentIndex = event.faceIndex ?? -1;
        const boundaryId = batch.boundaryIds[segmentIndex];
        if (!boundaryId) return;
        event.stopPropagation();
        onBoundary(boundaryId);
      }}
    />
  );
}

function createSegmentBatches(
  boundaries: PlateBoundary[],
  mode: RenderMode,
  cutDirection: THREE.Vector3,
  renderResamplingKm: number,
): SegmentBatch[] {
  const groups = new Map<BoundaryType, SegmentBatch>(
    (Object.keys(STYLE) as BoundaryType[]).map((type) => [
      type,
      { type, positions: [], boundaryIds: [] },
    ]),
  );

  for (const boundary of boundaries) {
    const batch = groups.get(boundary.type);
    if (!batch) continue;
    const path = resamplePath(boundary.points, renderResamplingKm);
    for (let index = 0; index < path.length - 1; index += 1) {
      const start = new THREE.Vector3(
        ...lonLatToSurfaceArray(path[index], DISPLAY_RADIUS),
      );
      const end = new THREE.Vector3(
        ...lonLatToSurfaceArray(path[index + 1], DISPLAY_RADIUS),
      );
      const midpoint = start.clone().add(end).normalize();
      if (
        isCutawayMode(mode) &&
        midpoint.y > 0 &&
        midpoint.x * cutDirection.x + midpoint.z * cutDirection.z > 0
      ) {
        continue;
      }
      batch.positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
      batch.boundaryIds.push(boundary.id);
    }
  }

  return [...groups.values()].filter((batch) => batch.positions.length > 0);
}

export function resamplePath(
  points: GeoPoint[],
  maximumStepKm = DEFAULT_RESAMPLING_KM,
): GeoPoint[] {
  if (points.length < 2) return points;
  const output: GeoPoint[] = [points[0]];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const subdivisions = Math.max(
      1,
      Math.ceil(haversineKm(start, end) / maximumStepKm),
    );
    for (let step = 1; step <= subdivisions; step += 1) {
      output.push(interpolateGreatCircle(start, end, step / subdivisions));
    }
  }
  return output;
}
