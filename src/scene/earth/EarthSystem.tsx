import { Html, Line, useTexture } from '@react-three/drei';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { RenderMode } from '../../types';
import { useObservatoryStore } from '../../store/observatoryStore';
import { vectorToLonLat } from '../../utils/coordinates';
import { cutDirectionFromAngle, isCutawayMode } from '../earthEngine';
import { resolveQualityProfile } from '../renderer/qualityProfiles';
import {
  createQuarterCutShellGeometry,
  cutawayBoundaryArcPoints,
} from './geometry/cutawayShell';
import { createEquirectangularSphereGeometry } from './geometry/equirectangularSphere';
import {
  createAtmosphereMaterial,
  createCloudMaterial,
  createEarthSurfaceMaterial,
  createGeologicalMaterial,
  updateGeologicalMaterialTime,
} from './materials/geologicalMaterials';
import {
  GEOLOGICAL_LAYERS,
  type GeologicalLayerModel,
} from './layerModel';

interface EarthSystemProps {
  mode: RenderMode;
  onSurfacePoint: (point: { longitude: number; latitude: number }) => void;
}

const EXPLODED_OFFSETS: Record<string, number> = {
  surface: -1.36,
  'upper-mantle': -0.75,
  'transition-zone': -0.14,
  'lower-mantle': 0.48,
  'outer-core': 1.06,
  'inner-core': 1.5,
};

export function EarthSystem({ mode, onSurfacePoint }: EarthSystemProps) {
  const quality = useObservatoryStore((state) => state.quality);
  const cutaway = useObservatoryStore((state) => state.cutaway);
  const layerSettings = useObservatoryStore((state) => state.layerSettings);
  const globalOpacity = useObservatoryStore((state) => state.globalOpacity);
  const displayScale = useObservatoryStore((state) => state.displayScale);
  const profile = useMemo(
    () =>
      resolveQualityProfile(
        quality,
        typeof window === 'undefined' ? 1 : window.devicePixelRatio,
      ),
    [quality],
  );
  const cutDirection = useMemo(
    () => cutDirectionFromAngle(cutaway.angle),
    [cutaway.angle],
  );
  const showsInterior =
    isCutawayMode(mode) || mode === 'exploded' || mode === 'xray';

  return (
    <group name="EarthSystem">
      <SurfaceEarth
        mode={mode}
        cutDirection={cutDirection}
        profile={profile}
        displayScale={displayScale}
        onSurfacePoint={onSurfacePoint}
      />
      {showsInterior
        ? GEOLOGICAL_LAYERS.slice(1).map((layer) => {
            const setting = layerSettings[layer.id];
            if (!setting?.visible) return null;
            return (
              <GeologicalShell
                key={layer.id}
                layer={layer}
                mode={mode}
                cutDirection={cutDirection}
                opacity={setting.opacity * globalOpacity}
                xray={setting.xray}
                radialSegments={profile.radialSegments}
                verticalSegments={profile.verticalSegments}
                displayScale={displayScale}
                materialDetail={profile.id === 'low' ? 'low' : 'full'}
              />
            );
          })
        : null}
      {isCutawayMode(mode) || mode === 'xray' ? (
        <LayerBoundarySystem cutDirection={cutDirection} />
      ) : null}
    </group>
  );
}

function SurfaceEarth({
  mode,
  cutDirection,
  profile,
  displayScale,
  onSurfacePoint,
}: {
  mode: RenderMode;
  cutDirection: THREE.Vector3;
  profile: ReturnType<typeof resolveQualityProfile>;
  displayScale: 'physical' | 'exaggerated';
  onSurfacePoint: EarthSystemProps['onSurfacePoint'];
}) {
  const surfaceTexture = useTexture(profile.surfaceTexture);
  const reliefTexture = useTexture(profile.reliefTexture);
  const cloudTexture = useTexture(profile.cloudTexture);
  const { gl } = useThree();
  const surfaceSetting = useObservatoryStore(
    (state) => state.layerSettings.surface,
  );
  const cloudSetting = useObservatoryStore(
    (state) => state.layerSettings.clouds,
  );
  const atmosphereSetting = useObservatoryStore(
    (state) => state.layerSettings.atmosphere,
  );
  const globalOpacity = useObservatoryStore((state) => state.globalOpacity);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const groupRef = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const cutEnabled =
    isCutawayMode(mode) || mode === 'exploded' || mode === 'xray';
  const crust = GEOLOGICAL_LAYERS[0];
  const opacity = normalizedSolidOpacity(
    surfaceSetting.opacity * globalOpacity,
    mode === 'xray',
  );

  useMemo(() => {
    const anisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
    surfaceTexture.colorSpace = THREE.SRGBColorSpace;
    surfaceTexture.anisotropy = anisotropy;
    surfaceTexture.wrapS = THREE.RepeatWrapping;
    surfaceTexture.wrapT = THREE.ClampToEdgeWrapping;
    surfaceTexture.needsUpdate = true;
    reliefTexture.colorSpace = THREE.SRGBColorSpace;
    reliefTexture.anisotropy = anisotropy;
    reliefTexture.wrapS = THREE.RepeatWrapping;
    reliefTexture.wrapT = THREE.ClampToEdgeWrapping;
    reliefTexture.needsUpdate = true;
    cloudTexture.colorSpace = THREE.SRGBColorSpace;
    cloudTexture.anisotropy = Math.min(8, anisotropy);
    cloudTexture.wrapS = THREE.RepeatWrapping;
    cloudTexture.wrapT = THREE.ClampToEdgeWrapping;
    cloudTexture.needsUpdate = true;
  }, [cloudTexture, gl, reliefTexture, surfaceTexture]);

  const cutGeometry = useMemo(
    () =>
      createQuarterCutShellGeometry(
        displayScale === 'physical'
          ? crust.physicalInnerRadius
          : crust.displayInnerRadius,
        crust.displayOuterRadius,
        cutDirection,
        {
          radialSegments: profile.radialSegments,
          verticalSegments: profile.verticalSegments,
        },
      ),
    [
      crust.displayInnerRadius,
      crust.physicalInnerRadius,
      crust.displayOuterRadius,
      cutDirection,
      displayScale,
      profile.radialSegments,
      profile.verticalSegments,
    ],
  );
  const fullGeometry = useMemo(
    () =>
      createEquirectangularSphereGeometry(
        1,
        profile.radialSegments,
        profile.verticalSegments * 2,
      ),
    [profile.radialSegments, profile.verticalSegments],
  );
  const cloudCutGeometry = useMemo(
    () =>
      createQuarterCutShellGeometry(1.001, 1.008, cutDirection, {
        radialSegments: Math.max(40, Math.floor(profile.radialSegments * 0.72)),
        verticalSegments: Math.max(
          18,
          Math.floor(profile.verticalSegments * 0.72),
        ),
      }),
    [cutDirection, profile.radialSegments, profile.verticalSegments],
  );
  const cloudFullGeometry = useMemo(
    () =>
      createEquirectangularSphereGeometry(
        1.008,
        Math.max(48, Math.floor(profile.radialSegments * 0.72)),
        Math.max(24, profile.verticalSegments),
      ),
    [profile.radialSegments, profile.verticalSegments],
  );
  const surfaceMaterial = useMemo(
    () => createEarthSurfaceMaterial(surfaceTexture, opacity, reliefTexture),
    [opacity, reliefTexture, surfaceTexture],
  );
  const crustMaterial = useMemo(
    () =>
      createGeologicalMaterial(
        crust,
        normalizedSolidOpacity(surfaceSetting.opacity * globalOpacity, false),
        'shell',
        profile.id === 'low' ? 'low' : 'full',
      ),
    [crust, globalOpacity, profile.id, surfaceSetting.opacity],
  );
  const crustCapMaterial = useMemo(
    () =>
      createGeologicalMaterial(
        crust,
        normalizedSolidOpacity(surfaceSetting.opacity * globalOpacity, false),
        'cap',
        profile.id === 'low' ? 'low' : 'full',
      ),
    [crust, globalOpacity, profile.id, surfaceSetting.opacity],
  );
  const cloudMaterial = useMemo(
    () =>
      createCloudMaterial(
        cloudTexture,
        profile.cloudOpacity *
          (cloudSetting?.opacity ?? 0.72) *
          globalOpacity,
      ),
    [cloudSetting?.opacity, cloudTexture, globalOpacity, profile.cloudOpacity],
  );
  const invisibleMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );
  const atmosphereMaterial = useMemo(
    () =>
      createAtmosphereMaterial(
        isCutawayMode(mode),
        cutDirection,
        0.22 * (atmosphereSetting?.opacity ?? 0.72) * globalOpacity,
      ),
    [atmosphereSetting?.opacity, cutDirection, globalOpacity, mode],
  );

  useFrame((_, delta) => {
    const target = mode === 'exploded' ? EXPLODED_OFFSETS.surface : 0;
    if (groupRef.current) {
      groupRef.current.position.x = reducedMotion
        ? target
        : THREE.MathUtils.damp(groupRef.current.position.x, target, 4.8, delta);
    }
    if (!reducedMotion && cloudSetting?.visible) {
      cloudTexture.offset.x =
        (cloudTexture.offset.x + delta * 0.00045) % 1;
    }
  });

  useEffect(
    () => () => {
      cutGeometry.dispose();
      fullGeometry.dispose();
      cloudCutGeometry.dispose();
      cloudFullGeometry.dispose();
      surfaceMaterial.dispose();
      crustMaterial.dispose();
      crustCapMaterial.dispose();
      cloudMaterial.dispose();
      invisibleMaterial.dispose();
      atmosphereMaterial.dispose();
    },
    [
      atmosphereMaterial,
      cloudCutGeometry,
      cloudFullGeometry,
      cloudMaterial,
      crustMaterial,
      crustCapMaterial,
      cutGeometry,
      fullGeometry,
      invisibleMaterial,
      surfaceMaterial,
    ],
  );

  const geometry = cutEnabled ? cutGeometry : fullGeometry;
  const surfaceMaterials = cutEnabled
    ? [surfaceMaterial, crustMaterial, crustCapMaterial]
    : surfaceMaterial;
  const cloudGeometry = cutEnabled ? cloudCutGeometry : cloudFullGeometry;

  return (
    <group ref={groupRef} name="SurfaceEarth">
      {surfaceSetting.visible ? (
        <mesh
          geometry={geometry}
          material={surfaceMaterials}
          castShadow={false}
          receiveShadow
          onPointerDown={(event: ThreeEvent<PointerEvent>) => {
            event.stopPropagation();
            if (mode === 'exploded') {
              setSelected({ type: 'layer', id: crust.id });
              return;
            }
            onSurfacePoint(vectorToLonLat(event.point));
          }}
        />
      ) : null}
      {surfaceSetting.visible && mode === 'exploded' ? (
        <>
          <ExplodedShellOutline
            radius={crust.displayOuterRadius}
            color="#79d9eb"
            cutDirection={cutDirection}
          />
          <ExplodedLayerAnnotation
            label={crust.label}
            radius={crust.displayOuterRadius}
            color="#79d9eb"
          />
        </>
      ) : null}
      {cloudSetting?.visible &&
      mode !== 'exploded' &&
      mode !== 'xray' ? (
        <mesh
          geometry={cloudGeometry}
          material={
            cutEnabled
              ? [cloudMaterial, invisibleMaterial, invisibleMaterial]
              : cloudMaterial
          }
          renderOrder={14}
        />
      ) : null}
      {atmosphereSetting?.visible &&
      mode !== 'exploded' &&
      mode !== 'xray' ? (
        <mesh material={atmosphereMaterial} scale={1.038} renderOrder={12}>
          <sphereGeometry args={[1, ...profile.atmosphereSegments]} />
        </mesh>
      ) : null}
    </group>
  );
}

function GeologicalShell({
  layer,
  mode,
  cutDirection,
  opacity,
  xray,
  radialSegments,
  verticalSegments,
  displayScale,
  materialDetail,
}: {
  layer: GeologicalLayerModel;
  mode: RenderMode;
  cutDirection: THREE.Vector3;
  opacity: number;
  xray: boolean;
  radialSegments: number;
  verticalSegments: number;
  displayScale: 'physical' | 'exaggerated';
  materialDetail: 'full' | 'low';
}) {
  const groupRef = useRef<THREE.Group>(null);
  const reducedMotion = useReducedMotion();
  const setSelected = useObservatoryStore((state) => state.setSelected);
  const isTransparent = xray;
  const materialOpacity = normalizedSolidOpacity(opacity, isTransparent);
  const geometry = useMemo(
    () =>
      createQuarterCutShellGeometry(
        displayScale === 'physical'
          ? layer.physicalInnerRadius
          : layer.displayInnerRadius,
        displayScale === 'physical'
          ? layer.physicalOuterRadius
          : layer.displayOuterRadius,
        cutDirection,
        { radialSegments, verticalSegments },
      ),
    [
      cutDirection,
      displayScale,
      layer.displayInnerRadius,
      layer.displayOuterRadius,
      layer.physicalInnerRadius,
      layer.physicalOuterRadius,
      radialSegments,
      verticalSegments,
    ],
  );
  const material = useMemo(
    () =>
      createGeologicalMaterial(
        layer,
        materialOpacity,
        'shell',
        materialDetail,
      ),
    [layer, materialDetail, materialOpacity],
  );
  const capMaterial = useMemo(
    () =>
      createGeologicalMaterial(
        layer,
        materialOpacity,
        'cap',
        materialDetail,
      ),
    [layer, materialDetail, materialOpacity],
  );

  useFrame((state, delta) => {
    updateGeologicalMaterialTime(material, state.clock.elapsedTime);
    updateGeologicalMaterialTime(capMaterial, state.clock.elapsedTime);
    const target = mode === 'exploded' ? EXPLODED_OFFSETS[layer.id] : 0;
    if (groupRef.current) {
      groupRef.current.position.x = reducedMotion
        ? target
        : THREE.MathUtils.damp(groupRef.current.position.x, target, 4.8, delta);
    }
  });
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      capMaterial.dispose();
    },
    [capMaterial, geometry, material],
  );

  return (
    <group ref={groupRef} name={`GeologicalLayer:${layer.id}`}>
      <mesh
        geometry={geometry}
        material={[material, material, capMaterial]}
        renderOrder={4}
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          if (mode !== 'exploded') return;
          event.stopPropagation();
          setSelected({ type: 'layer', id: layer.id });
        }}
      />
      {mode === 'exploded' ? (
        <>
          <ExplodedShellOutline
            radius={layer.displayOuterRadius}
            color={layer.mineralColor}
            cutDirection={cutDirection}
          />
          <ExplodedLayerAnnotation
            label={layer.label}
            radius={layer.displayOuterRadius}
            color={layer.mineralColor}
          />
        </>
      ) : null}
    </group>
  );
}

function ExplodedShellOutline({
  radius,
  color,
  cutDirection,
}: {
  radius: number;
  color: string;
  cutDirection: THREE.Vector3;
}) {
  return (
    <group name="ExplodedShellOutline" renderOrder={9}>
      <Line
        points={cutawayBoundaryArcPoints(
          radius * 1.0012,
          'vertical',
          cutDirection,
          128,
        )}
        color={color}
        lineWidth={0.72}
        depthWrite={false}
        transparent
        opacity={0.58}
      />
      <Line
        points={cutawayBoundaryArcPoints(
          radius * 1.0012,
          'horizontal',
          cutDirection,
          128,
        )}
        color={color}
        lineWidth={0.68}
        depthWrite={false}
        transparent
        opacity={0.5}
      />
    </group>
  );
}

function ExplodedLayerAnnotation({
  label,
  radius,
  color,
}: {
  label: string;
  radius: number;
  color: string;
}) {
  const anchorY = Math.max(0.24, radius * 0.76);
  const labelY = Math.max(0.42, radius + 0.16);
  const labelX =
    label === 'Crust'
      ? -0.08
      : label === 'Upper Mantle'
        ? -0.04
        : label === 'Outer Core'
          ? 0.08
          : label === 'Inner Core'
            ? 0.12
            : 0;
  return (
    <group name={`ExplodedLabel:${label}`} renderOrder={80}>
      <Line
        points={[
          [0, anchorY, 0],
          [labelX, labelY, 0],
        ]}
        color={color}
        lineWidth={0.9}
        depthTest={false}
        depthWrite={false}
        transparent
        opacity={0.82}
        renderOrder={80}
      />
      <Html
        position={[labelX, labelY, 0]}
        center
        distanceFactor={4.2}
        zIndexRange={[80, 20]}
      >
        <button
          className="exploded-layer-label"
          style={{ '--exploded-color': color } as React.CSSProperties}
          onClick={(event) => event.stopPropagation()}
          type="button"
        >
          {label}
        </button>
      </Html>
    </group>
  );
}

function LayerBoundarySystem({
  cutDirection,
}: {
  cutDirection: THREE.Vector3;
}) {
  const radii = useMemo(
    () => [
      1,
      ...GEOLOGICAL_LAYERS.map((layer) => layer.displayInnerRadius).filter(
        (radius) => radius > 0,
      ),
    ],
    [],
  );
  return (
    <group name="LayerBoundarySystem" renderOrder={30}>
      {radii.map((radius, index) => {
        const coreBoundary = radius <= GEOLOGICAL_LAYERS[3].displayInnerRadius;
        const color =
          index <= 1 ? '#c4b99f' : coreBoundary ? '#ffb13b' : '#9b5e2e';
        return (
          <group key={radius}>
            <Line
              points={cutawayBoundaryArcPoints(
                radius,
                'vertical',
                cutDirection,
              )}
              color="#020506"
              lineWidth={index === 0 ? 3 : 2.1}
              transparent
              opacity={index === 0 ? 0.72 : 0.52}
            />
            <Line
              points={cutawayBoundaryArcPoints(
                radius,
                'vertical',
                cutDirection,
              )}
              color={color}
              lineWidth={index === 0 ? 1.28 : 0.76}
              transparent
              opacity={index === 0 ? 0.82 : 0.56}
            />
            <Line
              points={cutawayBoundaryArcPoints(
                radius,
                'horizontal',
                cutDirection,
              )}
              color="#020506"
              lineWidth={index === 0 ? 2.8 : 2}
              transparent
              opacity={index === 0 ? 0.68 : 0.5}
            />
            <Line
              points={cutawayBoundaryArcPoints(
                radius,
                'horizontal',
                cutDirection,
              )}
              color={color}
              lineWidth={index === 0 ? 1.2 : 0.72}
              transparent
              opacity={index === 0 ? 0.78 : 0.52}
            />
          </group>
        );
      })}
    </group>
  );
}

function normalizedSolidOpacity(value: number, xray: boolean): number {
  const clamped = THREE.MathUtils.clamp(value, 0, 1);
  if (xray) return clamped * 0.28;
  if (clamped <= 0.01) return 0;
  return 0.58 + Math.pow(clamped, 0.32) * 0.42;
}

function useReducedMotion(): boolean {
  const value = useRef(false);
  useEffect(() => {
    value.current = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
  }, []);
  return value.current;
}
