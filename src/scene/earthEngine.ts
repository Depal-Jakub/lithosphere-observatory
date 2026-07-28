import * as THREE from 'three';
import type { RenderMode } from '../types';

export function isCutawayMode(mode: RenderMode): boolean {
  return (
    mode === 'cutaway' ||
    mode === 'seismic' ||
    mode === 'field' ||
    mode === 'boreholes'
  );
}

export function cutDirectionFromAngle(angleDeg: number): THREE.Vector3 {
  const azimuth = THREE.MathUtils.degToRad(angleDeg - 20);
  return new THREE.Vector3(
    Math.sin(azimuth),
    0,
    Math.cos(azimuth),
  ).normalize();
}
