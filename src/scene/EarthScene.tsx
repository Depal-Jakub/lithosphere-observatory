import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import type { Borehole, EarthquakeEvent, ObservatoryData, SeismicStation } from '../types';
import { EARTH_RADIUS_KM } from '../data/layers';
import { useObservatoryStore } from '../store/observatoryStore';
import { depthColor, magnitudeSize } from '../utils/filtering';
import { haversineKm, interpolateGreatCircle, lonLatDepthToArray, lonLatToSurfaceArray, vectorToLonLat } from '../utils/coordinates';
import { sampleVolumeAt } from '../utils/simulation';
import { EarthSystem } from './earth/EarthSystem';
import { PlateBoundarySystem } from './overlays/PlateBoundarySystem';
import { BOREHOLE_DISPLAY_EXAGGERATION } from './earth/layerModel';
import { CAMERA_PRESETS } from './camera/cameraPresets';
import { cutDirectionFromAngle, isCutawayMode } from './earthEngine';

(THREE.Mesh.prototype as unknown as { raycast: typeof acceleratedRaycast }).raycast = acceleratedRaycast;
(THREE.BufferGeometry.prototype as unknown as { computeBoundsTree: typeof computeBoundsTree }).computeBoundsTree = computeBoundsTree;
(THREE.BufferGeometry.prototype as unknown as { disposeBoundsTree: typeof disposeBoundsTree }).disposeBoundsTree = disposeBoundsTree;

interface EarthSceneProps {
  data: ObservatoryData;
  filteredEvents: EarthquakeEvent[];
}

const DEFAULT_CAMERA: [number, number, number] = [-2.42, 0.5, 2.62];

export function EarthScene({ data, filteredEvents }: EarthSceneProps) {
  const quality = useObservatoryStore((state) => state.quality);
  const setRenderer = useObservatoryStore((state) => state.setRenderer);
  const dpr: [number, number] = quality === 'high' ? [1, 1.8] : quality === 'low' ? [1, 1] : [1, 1.45];

  return (
    <Canvas
      className="earth-canvas"
      camera={{ position: DEFAULT_CAMERA, fov: 35, near: 0.01, far: 80 }}
      dpr={dpr}
      gl={{
        antialias: quality !== 'low',
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      }}
      onCreated={({ gl, raycaster }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.14;
        gl.setClearColor('#020609', 1);
        raycaster.params.Points = { threshold: 0.04 };
        const context = gl.getContext();
        setRenderer(context instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL');
      }}
    >
      <color attach="background" args={['#020609']} />
      <SceneLighting />
      <CameraController data={data} />
      <RendererTelemetry />
      <SceneContent data={data} filteredEvents={filteredEvents} />
    </Canvas>
  );
}

function RendererTelemetry() {
  const setTelemetry = useObservatoryStore((state) => state.setTelemetry);
  const quality = useObservatoryStore((state) => state.quality);
  const frameCount = useRef(0);
  const sampleStart = useRef(0);
  const history = useRef<number[]>([]);

  useFrame(({ camera, clock, gl }) => {
    frameCount.current += 1;
    const elapsed = clock.elapsedTime;
    if (sampleStart.current === 0) sampleStart.current = elapsed;
    const sampleDuration = elapsed - sampleStart.current;
    if (sampleDuration < 0.75) return;

    const fps = frameCount.current / sampleDuration;
    const frameMs = 1000 / Math.max(1, fps);
    history.current = [...history.current.slice(-27), frameMs];
    const cameraGeo = vectorToLonLat(camera.position);
    const memory = (
      performance as Performance & {
        memory?: { usedJSHeapSize: number };
      }
    ).memory;
    const textureBudget =
      quality === 'high' ? 82 : quality === 'low' ? 22 : 66;
    const estimatedVramMb = Math.round(
      textureBudget +
        gl.info.memory.geometries * 0.34 +
        gl.info.memory.textures * 1.8,
    );

    setTelemetry({
      fps: Math.round(fps),
      frameMs,
      memoryMb: memory ? memory.usedJSHeapSize / 1024 / 1024 : null,
      estimatedVramMb,
      frameHistory: history.current,
      cameraLatitude: cameraGeo.latitude,
      cameraLongitude: cameraGeo.longitude,
      cameraAltitudeKm: Math.max(
        0,
        (camera.position.length() - 1) * EARTH_RADIUS_KM,
      ),
    });
    frameCount.current = 0;
    sampleStart.current = elapsed;
  });

  return null;
}

function SceneLighting() {
  return (
    <>
      <ambientLight intensity={0.24} />
      <hemisphereLight args={['#b9d9e3', '#1b0906', 0.5]} />
      <directionalLight position={[-4.8, 3.6, 4.2]} intensity={1.62} color="#e4f1f3" />
      <directionalLight position={[-2.5, 0.8, 3]} intensity={0.92} color="#bfdde4" />
      <directionalLight position={[3.2, -1.6, -2.8]} intensity={0.3} color="#50bfd7" />
      <directionalLight position={[1.8, 3.2, 1.2]} intensity={0.34} color="#ff9a52" />
      <pointLight position={[0, 0.04, 0]} intensity={1.02} color="#ff5612" distance={1.85} decay={2} />
      <pointLight position={[0.15, 0.28, 0.18]} intensity={0.42} color="#ffd074" distance={0.95} decay={2} />
    </>
  );
}

function SceneContent({ data, filteredEvents }: EarthSceneProps) {
  const mode = useObservatoryStore((state) => state.mode);
  const activeTool = useObservatoryStore((state) => state.activeTool);
  const addTransectPoint = useObservatoryStore((state) => state.addTransectPoint);
  const addMeasurementPoint = useObservatoryStore(
    (state) => state.addMeasurementPoint,
  );
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const selected = useObservatoryStore((state) => state.selected);
  const setVolume = useObservatoryStore((state) => state.setVolume);
  const volume = useObservatoryStore((state) => state.volume);
  const cutaway = useObservatoryStore((state) => state.cutaway);

  const selectedEvent =
    selected?.type === 'earthquake'
      ? data.earthquakes.events.find((event) => event.id === selected.id)
      : undefined;

  return (
    <group>
      <StarsField />
      <EarthSystem
        mode={mode}
        onSurfacePoint={(point) => {
          if (activeTool === 'transect') addTransectPoint(point);
          if (activeTool === 'measure') addMeasurementPoint(point);
          if (activeTool === 'probe') {
            const value = sampleVolumeAt(
              data.volumeValues,
              data.volume.resolution,
              point.longitude,
              point.latitude,
              cutaway.depthKm,
            );
            setSelected({
              type: 'fieldSample',
              ...point,
              depthKm: cutaway.depthKm,
              value,
            });
          }
        }}
      />
      <CutawayDepthProbe />
      <PlateBoundarySystem
        boundaries={data.plates.boundaries}
        renderResamplingKm={data.plates.metadata.renderResamplingKm}
      />
      <SeismicEvents events={filteredEvents} selectedId={selected?.type === 'earthquake' ? selected.id : undefined} />
      <Stations stations={data.stations.stations} />
      <BoreholePaths boreholes={data.boreholes.boreholes} />
      <TransectPath />
      <MeasurementPath />
      <SeismicRayPaths
        event={selectedEvent}
        stations={data.stations.stations}
      />
      <WavePropagation event={selectedEvent} />
      <VolumeField data={data} />
      <DepthAxis />
      {mode === 'field' ? (
        <mesh
          position={lonLatDepthToArray({ longitude: -20, latitude: 64, depthKm: 95 })}
          onPointerDown={(event) => {
            event.stopPropagation();
            const value = sampleVolumeAt(data.volumeValues, data.volume.resolution, -20, 64, 95);
            setSelected({ type: 'fieldSample', longitude: -20, latitude: 64, depthKm: 95, value });
            setVolume({ threshold: Math.round(Math.max(volume.threshold, value - 30)) });
          }}
        >
          <octahedronGeometry args={[0.026, 0]} />
          <meshBasicMaterial color="#b8f26d" />
        </mesh>
      ) : null}
    </group>
  );
}

function MeasurementPath() {
  const points = useObservatoryStore((state) => state.measurementPoints);
  if (points.length === 0) return null;
  const path =
    points.length === 2
      ? makeSurfacePath(points, 72)
      : [lonLatToSurfaceArray(points[0], 1.045)];
  return (
    <group name="MeasurementPath">
      {points.map((point, index) => (
        <mesh
          key={`${point.longitude}-${point.latitude}-${index}`}
          position={lonLatToSurfaceArray(point, 1.047)}
        >
          <octahedronGeometry args={[0.018, 0]} />
          <meshBasicMaterial color={index === 0 ? '#e7e2d8' : '#ffb000'} />
        </mesh>
      ))}
      {path.length > 1 ? (
        <Line
          points={path}
          color="#ffb000"
          lineWidth={2.6}
          dashed
          dashScale={18}
          dashSize={0.62}
          gapSize={0.42}
          depthTest={false}
          depthWrite={false}
          renderOrder={70}
        />
      ) : null}
    </group>
  );
}

function CameraController({ data }: { data: ObservatoryData }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const preset = useObservatoryStore((state) => state.cameraPreset);
  const cameraRevision = useObservatoryStore((state) => state.cameraRevision);
  const mode = useObservatoryStore((state) => state.mode);
  const selected = useObservatoryStore((state) => state.selected);
  const boreholeDescent = useObservatoryStore(
    (state) => state.boreholeDescent,
  );
  const { camera } = useThree();
  const targetPosition = useRef(new THREE.Vector3(...DEFAULT_CAMERA));
  const targetLookAt = useRef(new THREE.Vector3(0, -0.03, 0));
  const animating = useRef(true);

  useEffect(() => {
    const definition = CAMERA_PRESETS[preset] ?? CAMERA_PRESETS.overview;
    const next = {
      position: new THREE.Vector3(...definition.position),
      target: new THREE.Vector3(...definition.target),
    };

    if (preset === 'earthquake' && selected?.type === 'earthquake') {
      const event = data.earthquakes.events.find((item) => item.id === selected.id);
      if (event) {
        const normal = new THREE.Vector3(...lonLatToSurfaceArray(event, 1)).normalize();
        next.position.copy(normal.multiplyScalar(3.72)).add(new THREE.Vector3(0, 0.24, 0));
        next.target.copy(new THREE.Vector3(...lonLatDepthToArray(event)).multiplyScalar(0.18));
      }
    }

    if (preset === 'borehole' && selected?.type === 'borehole') {
      const borehole = data.boreholes.boreholes.find((item) => item.id === selected.id);
      if (borehole) {
        if (boreholeDescent.active) {
          const point = sampleBoreholeDisplayPoint(
            borehole,
            boreholeDescent.depthKm,
          );
          const normal = point.clone().normalize();
          const side = new THREE.Vector3(0, 1, 0).cross(normal);
          if (side.lengthSq() < 0.001) side.set(1, 0, 0);
          side.normalize();
          next.target.copy(point);
          next.position
            .copy(point)
            .addScaledVector(normal, 0.4)
            .addScaledVector(side, 0.28);
        } else {
          const normal = new THREE.Vector3(
            ...lonLatToSurfaceArray(borehole.collar, 1),
          ).normalize();
          next.position
            .copy(normal.multiplyScalar(3.82))
            .add(new THREE.Vector3(0, 0.22, 0));
          next.target.copy(normal.multiplyScalar(0.14));
        }
      }
    }

    targetPosition.current.copy(next.position);
    targetLookAt.current.copy(next.target);
    animating.current = true;
  }, [
    boreholeDescent.active,
    boreholeDescent.depthKm,
    cameraRevision,
    data,
    mode,
    preset,
    selected,
  ]);

  useFrame((_, delta) => {
    if (!animating.current) return;
    const ease = 1 - Math.exp(-delta * 4.4);
    camera.position.lerp(targetPosition.current, ease);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLookAt.current, ease);
      controlsRef.current.update();
    }
    if (
      camera.position.distanceTo(targetPosition.current) < 0.003 &&
      (!controlsRef.current || controlsRef.current.target.distanceTo(targetLookAt.current) < 0.003)
    ) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.58}
      zoomSpeed={0.72}
      zoomToCursor
      minDistance={
        mode === 'xray'
          ? 0.16
          : boreholeDescent.active
            ? 0.22
            : 2.25
      }
      maxDistance={mode === 'xray' ? 1.45 : 5.4}
      minPolarAngle={0.18}
      maxPolarAngle={2.92}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
}

function CutawayDepthProbe() {
  const mode = useObservatoryStore((state) => state.mode);
  const cutaway = useObservatoryStore((state) => state.cutaway);
  const opacity = useObservatoryStore(
    (state) => state.observationOpacity.boreholes * state.globalOpacity,
  );
  const cutDirection = useMemo(() => cutDirectionFromAngle(cutaway.angle), [cutaway.angle]);
  const tangent = useMemo(
    () => new THREE.Vector3(cutDirection.z, 0, -cutDirection.x).normalize(),
    [cutDirection],
  );
  if (!isCutawayMode(mode) || opacity <= 0.01) return null;

  const offset = cutDirection.clone().multiplyScalar(0.007);
  const lateral = tangent.clone().multiplyScalar(-0.1);
  const pointAt = (depth: number): [number, number, number] => [
    offset.x + lateral.x,
    0.94 - depth * 0.62,
    offset.z + lateral.z,
  ];

  return (
    <group renderOrder={62}>
      <Line
        points={[pointAt(0), pointAt(1)]}
        color="#d7e83e"
        lineWidth={1.45}
        transparent
        opacity={opacity * 0.86}
        depthTest={false}
        depthWrite={false}
      />
      <Line
        points={[
          [pointAt(0)[0] + tangent.x * 0.018, pointAt(0)[1], pointAt(0)[2] + tangent.z * 0.018],
          [pointAt(1)[0] + tangent.x * 0.018, pointAt(1)[1], pointAt(1)[2] + tangent.z * 0.018],
        ]}
        color="#55e6e0"
        lineWidth={0.55}
        transparent
        opacity={opacity * 0.64}
        depthTest={false}
        depthWrite={false}
      />
      {[0, 0.42, 0.78, 1].map((depth, index) => (
        <mesh key={depth} position={pointAt(depth)} renderOrder={63}>
          <sphereGeometry args={[index === 0 ? 0.012 : 0.008, 16, 10]} />
          <meshBasicMaterial
            color={index === 0 ? '#f4f2dd' : index === 3 ? '#ff9d26' : '#d7e83e'}
            depthTest={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function SeismicEvents({ events, selectedId }: { events: EarthquakeEvent[]; selectedId?: string }) {
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const opacity = useObservatoryStore((state) => state.observationOpacity.events * state.globalOpacity);
  const mode = useObservatoryStore((state) => state.mode);
  const cutaway = useObservatoryStore((state) => state.cutaway);
  const cutDirection = useMemo(() => cutDirectionFromAngle(cutaway.angle), [cutaway.angle]);
  const geometry = useMemo(() => {
    const positions = new Float32Array(events.length * 3);
    const colors = new Float32Array(events.length * 3);
    const sizes = new Float32Array(events.length);
    const color = new THREE.Color();
    events.forEach((event, index) => {
      const [x, y, z] = lonLatDepthToArray(event);
      const removed =
        isCutawayMode(mode) &&
        y > 0 &&
        x * cutDirection.x + z * cutDirection.z > 0;
      positions[index * 3] = removed ? 100 : x;
      positions[index * 3 + 1] = removed ? 100 : y;
      positions[index * 3 + 2] = removed ? 100 : z;
      color.set(depthColor(event.depthKm));
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
      sizes[index] = magnitudeSize(event.magnitude);
    });
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    buffer.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    return buffer;
  }, [cutDirection, events, mode]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: opacity * 0.62 },
        },
        vertexShader: `
          attribute float size;
          varying vec3 vColor;
          void main() {
            vColor = color;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(size * (1.65 / -mvPosition.z), 1.4, 6.2);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vColor;
          void main() {
            vec2 point = gl_PointCoord - vec2(0.5);
            float distanceSquared = dot(point, point);
            if (distanceSquared > 0.25) discard;
            float edge = smoothstep(0.25, 0.045, distanceSquared);
            gl_FragColor = vec4(vColor, edge * uOpacity);
          }
        `,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [opacity],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const selectedEvent = selectedId ? events.find((event) => event.id === selectedId) : undefined;
  if (opacity <= 0.01 || mode === 'exploded') return null;

  return (
    <group>
      <points
        geometry={geometry}
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          if (typeof event.index === 'number' && events[event.index]) {
            setSelected({ type: 'earthquake', id: events[event.index].id });
          }
        }}
      >
        <primitive attach="material" object={material} />
      </points>
      {selectedEvent ? <EventHalo event={selectedEvent} opacity={opacity} /> : null}
    </group>
  );
}

function EventHalo({ event, opacity }: { event: EarthquakeEvent; opacity: number }) {
  const reduced = useReducedMotion();
  const ringRef = useRef<THREE.Group>(null);
  const surface = useMemo(() => new THREE.Vector3(...lonLatToSurfaceArray(event, 1.019)), [event]);
  const hypocenter = useMemo(() => new THREE.Vector3(...lonLatDepthToArray(event)), [event]);
  const quaternion = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), surface.clone().normalize()),
    [surface],
  );

  useFrame((state) => {
    if (!ringRef.current || reduced) return;
    const scale = 1 + Math.sin(state.clock.elapsedTime * 3.25) * 0.12;
    ringRef.current.scale.setScalar(scale);
  });

  return (
    <group>
      <Line points={[surface, hypocenter]} color="#f04b43" lineWidth={0.85} transparent opacity={opacity * 0.52} />
      <group ref={ringRef} position={surface} quaternion={quaternion}>
        {[0.024, 0.042, 0.064].map((radius, index) => (
          <mesh key={radius}>
            <ringGeometry args={[radius - 0.002, radius, 56]} />
            <meshBasicMaterial
              color={index === 0 ? '#ffffff' : '#f04b43'}
              transparent
              opacity={opacity * (0.98 - index * 0.2)}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}
        <mesh>
          <circleGeometry args={[0.0075, 28]} />
          <meshBasicMaterial color="#f04b43" side={THREE.DoubleSide} />
        </mesh>
      </group>
      <mesh position={hypocenter}>
        <sphereGeometry args={[0.014 + event.magnitude * 0.002, 20, 12]} />
        <meshBasicMaterial color="#ff6b35" transparent opacity={opacity} />
      </mesh>
    </group>
  );
}

function Stations({ stations }: { stations: SeismicStation[] }) {
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const selected = useObservatoryStore((state) => state.selected);
  const arrivals = useObservatoryStore((state) => state.wave.arrivals);
  const opacity = useObservatoryStore((state) => state.observationOpacity.stations * state.globalOpacity);
  const mode = useObservatoryStore((state) => state.mode);
  const cutaway = useObservatoryStore((state) => state.cutaway);
  const cutDirection = useMemo(() => cutDirectionFromAngle(cutaway.angle), [cutaway.angle]);
  if (opacity <= 0.01 || mode !== 'seismic') return null;

  return (
    <group>
      {stations.map((station) => {
        const stationPosition = lonLatToSurfaceArray(station, 1.026);
        if (
          isCutawayMode(mode) &&
          stationPosition[1] > 0 &&
          stationPosition[0] * cutDirection.x + stationPosition[2] * cutDirection.z > 0
        ) {
          return null;
        }
        const arrival = arrivals.find((item) => item.stationId === station.id);
        const color = arrival?.arrivedSurface ? '#b8f26d' : '#7ddde0';
        return (
          <StationMarker
            key={station.id}
            station={station}
            color={color}
            opacity={opacity}
            active={selected?.type === 'station' && selected.id === station.id}
            onSelect={() => setSelected({ type: 'station', id: station.id })}
          />
        );
      })}
    </group>
  );
}

function StationMarker({
  station,
  color,
  opacity,
  active,
  onSelect,
}: {
  station: SeismicStation;
  color: string;
  opacity: number;
  active: boolean;
  onSelect: () => void;
}) {
  const position = useMemo(() => new THREE.Vector3(...lonLatToSurfaceArray(station, 1.026)), [station]);
  const quaternion = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), position.clone().normalize()),
    [position],
  );
  return (
    <group position={position} quaternion={quaternion}>
      <mesh
        scale={active ? 1.45 : 1}
        rotation={[Math.PI / 2, 0, 0]}
        onPointerDown={(event) => {
          event.stopPropagation();
          onSelect();
        }}
      >
        <ringGeometry args={[0.0055, 0.008, 28]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={opacity * 0.9}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.0024, 20]} />
        <meshBasicMaterial
          color={active ? '#f2f4ec' : color}
          transparent
          opacity={opacity}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function BoreholePaths({ boreholes }: { boreholes: Borehole[] }) {
  const mode = useObservatoryStore((state) => state.mode);
  const selected = useObservatoryStore((state) => state.selected);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const opacity = useObservatoryStore((state) => state.observationOpacity.boreholes * state.globalOpacity);
  const cutaway = useObservatoryStore((state) => state.cutaway);
  const cutDirection = useMemo(() => cutDirectionFromAngle(cutaway.angle), [cutaway.angle]);
  if (mode !== 'boreholes' || opacity <= 0.01) return null;

  return (
    <group>
      {boreholes.map((borehole) => {
        const collar = lonLatToSurfaceArray(borehole.collar, 1.015);
        if (
          isCutawayMode(mode) &&
          collar[1] > 0 &&
          collar[0] * cutDirection.x + collar[2] * cutDirection.z > 0
        ) {
          return null;
        }
        const active = selected?.type === 'borehole' && selected.id === borehole.id;
        return (
          <BoreholeTube
            key={borehole.id}
            borehole={borehole}
            active={active}
            opacity={opacity}
            onSelect={() => setSelected({ type: 'borehole', id: borehole.id })}
          />
        );
      })}
    </group>
  );
}

function BoreholeTube({
  borehole,
  active,
  opacity,
  onSelect,
}: {
  borehole: Borehole;
  active: boolean;
  opacity: number;
  onSelect: () => void;
}) {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        borehole.path.map(
          (point) =>
            new THREE.Vector3(
              ...lonLatDepthToArray({
                ...point,
                depthKm:
                  point.depthKm * BOREHOLE_DISPLAY_EXAGGERATION,
              }),
            ),
        ),
        false,
        'centripetal',
      ),
    [borehole.path],
  );
  const geometry = useMemo(
    () =>
      new THREE.TubeGeometry(
        curve,
        Math.max(24, borehole.path.length * 5),
        active ? 0.0048 : 0.0027,
        6,
        false,
      ),
    [active, borehole.path.length, curve],
  );
  const collar = useMemo(
    () => new THREE.Vector3(...lonLatToSurfaceArray(borehole.collar, 1.015)),
    [borehole.collar],
  );
  const quaternion = useMemo(
    () =>
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        collar.clone().normalize(),
      ),
    [collar],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh
        geometry={geometry}
        renderOrder={active ? 66 : 8}
        onPointerDown={(event) => {
          event.stopPropagation();
          onSelect();
        }}
      >
        <meshStandardMaterial
          color={active ? '#b8f26d' : '#d8ddda'}
          emissive={active ? '#334614' : '#151b1c'}
          emissiveIntensity={active ? 0.5 : 0.14}
          roughness={0.52}
          depthTest={!active}
          depthWrite={!active}
          transparent
          opacity={opacity * (active ? 1 : 0.64)}
        />
      </mesh>
      <group position={collar} quaternion={quaternion}>
        <mesh
          onPointerDown={(event) => {
            event.stopPropagation();
            onSelect();
          }}
        >
          <coneGeometry args={[active ? 0.011 : 0.006, active ? 0.027 : 0.018, 6]} />
          <meshBasicMaterial
            color={active ? '#b8f26d' : '#e7e2d8'}
            transparent
            opacity={opacity * (active ? 1 : 0.58)}
          />
        </mesh>
        {active ? (
          <>
            <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={68}>
              <torusGeometry args={[0.016, 0.0018, 8, 44]} />
              <meshBasicMaterial
                color="#b8f26d"
                depthTest={false}
                depthWrite={false}
                transparent
                opacity={0.94}
              />
            </mesh>
            <mesh
              rotation={[Math.PI / 2, 0, 0]}
              scale={1.55}
              renderOrder={67}
            >
              <torusGeometry args={[0.016, 0.001, 8, 44]} />
              <meshBasicMaterial
                color="#55e6e0"
                depthTest={false}
                depthWrite={false}
                transparent
                opacity={0.44}
              />
            </mesh>
          </>
        ) : null}
      </group>
    </group>
  );
}

function sampleBoreholeDisplayPoint(
  borehole: Borehole,
  depthKm: number,
): THREE.Vector3 {
  const points = borehole.path;
  if (points.length === 0) {
    return new THREE.Vector3(...lonLatToSurfaceArray(borehole.collar, 1));
  }
  const clamped = THREE.MathUtils.clamp(depthKm, 0, borehole.maxDepthKm);
  const upperIndex = points.findIndex((point) => point.depthKm >= clamped);
  if (upperIndex <= 0) {
    return new THREE.Vector3(
      ...lonLatDepthToArray({
        ...points[0],
        depthKm: points[0].depthKm * BOREHOLE_DISPLAY_EXAGGERATION,
      }),
    );
  }
  if (upperIndex < 0) {
    const last = points[points.length - 1];
    return new THREE.Vector3(
      ...lonLatDepthToArray({
        ...last,
        depthKm: last.depthKm * BOREHOLE_DISPLAY_EXAGGERATION,
      }),
    );
  }
  const start = points[upperIndex - 1];
  const end = points[upperIndex];
  const t =
    (clamped - start.depthKm) /
    Math.max(0.0001, end.depthKm - start.depthKm);
  const startPosition = new THREE.Vector3(
    ...lonLatDepthToArray({
      ...start,
      depthKm: start.depthKm * BOREHOLE_DISPLAY_EXAGGERATION,
    }),
  );
  const endPosition = new THREE.Vector3(
    ...lonLatDepthToArray({
      ...end,
      depthKm: end.depthKm * BOREHOLE_DISPLAY_EXAGGERATION,
    }),
  );
  return startPosition.lerp(endPosition, t);
}

function TransectPath() {
  const points = useObservatoryStore((state) => state.transectPoints);
  const cursor = useObservatoryStore((state) => state.transectCursor);
  const mode = useObservatoryStore((state) => state.mode);
  if (points.length < 1 || mode === 'exploded') return null;
  const path =
    points.length > 1
      ? makeSurfacePath(points, 32)
      : [lonLatToSurfaceArray(points[0], 1.04)];
  return (
    <group>
      {points.map((point, index) => (
        <mesh key={`${point.longitude}-${point.latitude}-${index}`} position={lonLatToSurfaceArray(point, 1.042)}>
          <boxGeometry args={[0.026, 0.026, 0.026]} />
          <meshBasicMaterial color={index === points.length - 1 ? '#ff6b35' : '#55e6e0'} />
        </mesh>
      ))}
      {path.length > 1 ? (
        <Line points={path} color="#55e6e0" lineWidth={2.4} transparent opacity={0.92} />
      ) : null}
      {cursor ? (
        <mesh position={lonLatToSurfaceArray(cursor, 1.052)}>
          <sphereGeometry args={[0.024, 18, 12]} />
          <meshBasicMaterial color="#e7e2d8" />
        </mesh>
      ) : null}
    </group>
  );
}

function SeismicRayPaths({
  event,
  stations,
}: {
  event?: EarthquakeEvent;
  stations: SeismicStation[];
}) {
  const mode = useObservatoryStore((state) => state.mode);
  const waveActive = useObservatoryStore((state) => state.wave.active);
  const pOpacity = useObservatoryStore((state) => state.observationOpacity['p-wave'] * state.globalOpacity);
  const sOpacity = useObservatoryStore((state) => state.observationOpacity['s-wave'] * state.globalOpacity);
  const paths = useMemo(() => {
    if (!event) return [];
    return stations
      .map((station) => ({
        station,
        distanceKm: haversineKm(event, station),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3)
      .map(({ station }, rank) => {
        return {
          id: station.id,
          p: createBodyWavePath(event, station, 'p'),
          s: createBodyWavePath(event, station, 's'),
          opacityScale: 1 - rank * 0.18,
        };
      });
  }, [event, stations]);

  if (
    !event ||
    !waveActive ||
    (mode !== 'cutaway' && mode !== 'seismic') ||
    (pOpacity <= 0.01 && sOpacity <= 0.01)
  ) {
    return null;
  }

  return (
    <group>
      {paths.map((path) => (
        <group key={path.id}>
          {pOpacity > 0.01 ? (
            <Line
              points={path.p}
              color="#55e6e0"
              lineWidth={1.04}
              transparent
              opacity={pOpacity * 0.5 * path.opacityScale}
              depthTest={false}
              depthWrite={false}
              renderOrder={61}
            />
          ) : null}
          {sOpacity > 0.01 && path.s ? (
            <Line
              points={path.s}
              color="#ff6b35"
              lineWidth={0.86}
              transparent
              opacity={sOpacity * 0.4 * path.opacityScale}
              dashed
              dashScale={28}
              dashSize={0.6}
              gapSize={0.52}
              depthTest={false}
              depthWrite={false}
              renderOrder={60}
            />
          ) : null}
        </group>
      ))}
    </group>
  );
}

function createBodyWavePath(
  event: EarthquakeEvent,
  station: SeismicStation,
  type: 'p',
): THREE.Vector3[];
function createBodyWavePath(
  event: EarthquakeEvent,
  station: SeismicStation,
  type: 's',
): THREE.Vector3[] | null;
function createBodyWavePath(
  event: EarthquakeEvent,
  station: SeismicStation,
  type: 'p' | 's',
): THREE.Vector3[] | null {
  const sourceUnit = new THREE.Vector3(
    ...lonLatToSurfaceArray(event, 1),
  ).normalize();
  const targetUnit = new THREE.Vector3(
    ...lonLatToSurfaceArray(station, 1),
  ).normalize();
  const angularDistance = Math.acos(
    THREE.MathUtils.clamp(sourceUnit.dot(targetUnit), -1, 1),
  );
  const angularDistanceDeg = THREE.MathUtils.radToDeg(angularDistance);
  if (type === 's' && angularDistanceDeg > 103) return null;

  const sourceRadius = new THREE.Vector3(...lonLatDepthToArray(event)).length();
  const targetRadius = 1.006;
  const chordMinimum = Math.cos(angularDistance * 0.5);
  const minimumRadius =
    type === 'p'
      ? THREE.MathUtils.clamp(chordMinimum * 0.96, 0.11, 0.94)
      : THREE.MathUtils.clamp(chordMinimum * 0.97, 0.56, 0.95);
  const samples = Math.max(64, Math.ceil(angularDistanceDeg * 1.2));

  return Array.from({ length: samples + 1 }, (_, index) => {
    const t = index / samples;
    const surfacePoint = interpolateGreatCircle(event, station, t);
    const edgeRadius = THREE.MathUtils.lerp(sourceRadius, targetRadius, t);
    const inwardWeight = Math.pow(Math.sin(Math.PI * t), 1.18);
    const radius = THREE.MathUtils.lerp(
      edgeRadius,
      Math.min(edgeRadius, minimumRadius),
      inwardWeight,
    );
    return new THREE.Vector3(...lonLatToSurfaceArray(surfacePoint, radius));
  });
}

function WavePropagation({ event }: { event?: EarthquakeEvent }) {
  const wave = useObservatoryStore((state) => state.wave);
  const reduced = useReducedMotion();
  const pOpacity = useObservatoryStore((state) => state.observationOpacity['p-wave'] * state.globalOpacity);
  const sOpacity = useObservatoryStore((state) => state.observationOpacity['s-wave'] * state.globalOpacity);
  if (!event || !wave.active) return null;
  const eventPosition = lonLatDepthToArray(event);
  const pRadius = Math.min(1.6, (wave.elapsedSeconds * 8.1) / EARTH_RADIUS_KM);
  const sRadius = Math.min(1.45, (wave.elapsedSeconds * 4.55) / EARTH_RADIUS_KM);
  const surfaceRadius = Math.min(1.25, (wave.elapsedSeconds * 3.35) / EARTH_RADIUS_KM);

  return (
    <group>
      {pOpacity > 0.01 ? (
        <SphericalWavefront
          position={eventPosition}
          radius={Math.max(0.015, reduced ? 0.18 : pRadius)}
          color="#55e6e0"
          opacity={pOpacity * 0.062}
          minimumEarthRadius={0}
          maximumEarthRadius={1.012}
        />
      ) : null}
      {sOpacity > 0.01 ? (
        <SphericalWavefront
          position={eventPosition}
          radius={Math.max(0.012, reduced ? 0.13 : sRadius)}
          color="#ff6b35"
          opacity={sOpacity * 0.056}
          minimumEarthRadius={0.546}
          maximumEarthRadius={1.012}
        />
      ) : null}
      <SphericalWavefront
        position={eventPosition}
        radius={Math.max(0.012, reduced ? 0.21 : surfaceRadius)}
        color="#b8f26d"
        opacity={0.032}
        minimumEarthRadius={0.935}
        maximumEarthRadius={1.018}
      />
    </group>
  );
}

function SphericalWavefront({
  position,
  radius,
  color,
  opacity,
  minimumEarthRadius,
  maximumEarthRadius,
}: {
  position: [number, number, number];
  radius: number;
  color: string;
  opacity: number;
  minimumEarthRadius: number;
  maximumEarthRadius: number;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
          uMinimumEarthRadius: { value: minimumEarthRadius },
          uMaximumEarthRadius: { value: maximumEarthRadius },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        vertexShader: `
          varying vec3 vWaveWorldPosition;
          varying vec3 vWaveWorldNormal;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWaveWorldPosition = worldPosition.xyz;
            vWaveWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uMinimumEarthRadius;
          uniform float uMaximumEarthRadius;
          varying vec3 vWaveWorldPosition;
          varying vec3 vWaveWorldNormal;
          void main() {
            float earthRadius = length(vWaveWorldPosition);
            if (
              earthRadius < uMinimumEarthRadius ||
              earthRadius > uMaximumEarthRadius
            ) discard;
            vec3 viewDirection = normalize(cameraPosition - vWaveWorldPosition);
            float rim = pow(1.0 - abs(dot(normalize(vWaveWorldNormal), viewDirection)), 2.1);
            float interior = smoothstep(0.0, 0.42, rim) * 0.12;
            float alpha = uOpacity * (interior + rim * 1.85);
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(uColor * (0.68 + rim * 0.72), alpha);
          }
        `,
      }),
    [color, maximumEarthRadius, minimumEarthRadius, opacity],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh position={position} material={material} renderOrder={58}>
      <sphereGeometry args={[radius, 64, 32]} />
    </mesh>
  );
}

function VolumeField({ data }: { data: ObservatoryData }) {
  const mode = useObservatoryStore((state) => state.mode);
  const volume = useObservatoryStore((state) => state.volume);
  const quality = useObservatoryStore((state) => state.quality);
  const selected =
    data.volume.transferFunctions.find((item) => item.id === volume.transferFunction) ??
    data.volume.transferFunctions[0];
  if (mode !== 'field') return null;

  return (
    <group>
      {data.volume.anomalies.map((anomaly) => {
        const visible =
          selected.id === 'cool-slab'
            ? anomaly.deltaC < -70
            : anomaly.deltaC > volume.threshold * 0.6;
        if (
          anomaly.depthKm > volume.maxDepthKm ||
          (!visible && !volume.reduced)
        ) {
          return null;
        }
        const reduced = volume.reduced || quality === 'low';
        const radius = Math.max(
          0.045,
          (anomaly.radiusKm / EARTH_RADIUS_KM) * (reduced ? 0.42 : 0.62),
        );
        return (
          <VolumeAnomaly
            key={anomaly.id}
            position={lonLatDepthToArray(anomaly)}
            radius={radius}
            color={anomaly.deltaC < 0 ? '#55e6e0' : selected.color}
            opacity={volume.opacity}
            wireframe={volume.sliceAxis !== 'radial'}
            detail={reduced ? 1 : 2}
          />
        );
      })}
    </group>
  );
}

function VolumeAnomaly({
  position,
  radius,
  color,
  opacity,
  wireframe,
  detail,
}: {
  position: [number, number, number];
  radius: number;
  color: string;
  opacity: number;
  wireframe: boolean;
  detail: number;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        wireframe,
        vertexShader: `
          varying vec3 vVolumeWorldPosition;
          varying vec3 vVolumeNormal;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vVolumeWorldPosition = worldPosition.xyz;
            vVolumeNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec3 vVolumeWorldPosition;
          varying vec3 vVolumeNormal;
          void main() {
            if (length(vVolumeWorldPosition) > 0.998) discard;
            vec3 viewDirection = normalize(cameraPosition - vVolumeWorldPosition);
            float rim = pow(
              clamp(1.0 - abs(dot(normalize(vVolumeNormal), viewDirection)), 0.0, 1.0),
              2.2
            );
            gl_FragColor = vec4(uColor * (0.72 + rim * 0.5), uOpacity * (0.72 + rim * 0.28));
          }
        `,
      }),
    [color, opacity, wireframe],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh
      position={position}
      scale={[1.2, 0.78, 0.94]}
      material={material}
    >
      <icosahedronGeometry args={[radius, detail]} />
    </mesh>
  );
}

function DepthAxis() {
  const mode = useObservatoryStore((state) => state.mode);
  if (mode !== 'field' && mode !== 'exploded') return null;
  const ticks = [0, 100, 410, 660, 1000, 2900, 5150, 6371];
  return (
    <group position={[1.18, 0, 0.06]}>
      <Line points={[[0, -1, 0], [0, 1, 0]]} color="#e7e2d8" lineWidth={0.7} transparent opacity={0.38} />
      {ticks.map((tick) => {
        const y = 1 - (tick / EARTH_RADIUS_KM) * 2;
        return (
          <Line
            key={tick}
            points={[[-0.025, y, 0], [0.025, y, 0]]}
            color={tick > 2900 ? '#ff6b35' : '#55e6e0'}
            lineWidth={0.8}
            transparent
            opacity={0.56}
          />
        );
      })}
    </group>
  );
}

function StarsField() {
  const geometry = useMemo(() => {
    const count = 620;
    const points = new Float32Array(count * 3);
    let seed = 0x6d2b79f5;
    const random = () => {
      seed = Math.imul(seed ^ (seed >>> 15), seed | 1);
      seed ^= seed + Math.imul(seed ^ (seed >>> 7), seed | 61);
      return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296;
    };
    for (let index = 0; index < count; index += 1) {
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const radius = 7 + random() * 7;
      points[index * 3] = Math.sin(phi) * Math.cos(theta) * radius;
      points[index * 3 + 1] = Math.cos(phi) * radius;
      points[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute('position', new THREE.BufferAttribute(points, 3));
    return buffer;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial color="#dcecf2" size={0.012} transparent opacity={0.36} sizeAttenuation />
    </points>
  );
}

function makeSurfacePath(
  points: Array<{ longitude: number; latitude: number }>,
  subdivisions: number,
): [number, number, number][] {
  const path: [number, number, number][] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    for (let step = 0; step < subdivisions; step += 1) {
      path.push(
        lonLatToSurfaceArray(
          interpolateGreatCircle(points[index], points[index + 1], step / subdivisions),
          1.038,
        ),
      );
    }
  }
  path.push(lonLatToSurfaceArray(points[points.length - 1], 1.038));
  return path;
}

function useReducedMotion(): boolean {
  const reduced = useRef(false);
  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);
  return reduced.current;
}
