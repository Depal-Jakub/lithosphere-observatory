import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createEquirectangularSphereGeometry } from '../src/scene/earth/geometry/equirectangularSphere';

describe('equirectangular full-sphere geometry', () => {
  it('uses the same atan2(x,z) longitude convention as overlays and cutaways', () => {
    const geometry = createEquirectangularSphereGeometry(1, 32, 16);
    const position = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');

    expect(findNearestU(position, uv, new THREE.Vector3(0, 0, 1))).toBeCloseTo(
      0.5,
      4,
    );
    expect(findNearestU(position, uv, new THREE.Vector3(1, 0, 0))).toBeCloseTo(
      0.75,
      4,
    );
    expect(geometry.userData.longitudeConvention).toBe('atan2(x,z)');

    geometry.dispose();
  });
});

function findNearestU(
  position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  target: THREE.Vector3,
) {
  const point = new THREE.Vector3();
  let bestDot = Number.NEGATIVE_INFINITY;
  let bestU = Number.NaN;

  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index).normalize();
    const dot = point.dot(target);
    if (dot > bestDot) {
      bestDot = dot;
      bestU = uv.getX(index);
    }
  }

  return bestU;
}
