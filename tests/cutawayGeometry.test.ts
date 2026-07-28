import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createQuarterCutShellGeometry } from '../src/scene/earth/geometry/cutawayShell';

describe('closed quarter-cut shell geometry', () => {
  const direction = new THREE.Vector3(0.42, 0, 0.91).normalize();
  const innerRadius = 0.55;
  const outerRadius = 0.9;
  const geometry = createQuarterCutShellGeometry(
    innerRadius,
    outerRadius,
    direction,
    { radialSegments: 40, verticalSegments: 18 },
  );

  it('never exceeds the layer outer radius', () => {
    const position = geometry.getAttribute('position');
    for (let index = 0; index < position.count; index += 1) {
      const radius = Math.hypot(
        position.getX(index),
        position.getY(index),
        position.getZ(index),
      );
      expect(radius).toBeLessThanOrEqual(outerRadius + 1e-6);
    }
    expect(geometry.boundingSphere?.radius).toBeLessThanOrEqual(
      outerRadius + 1e-6,
    );
  });

  it('has finite normalized normals and no NaN attributes', () => {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let index = 0; index < position.count; index += 1) {
      expect(Number.isFinite(position.getX(index))).toBe(true);
      expect(Number.isFinite(position.getY(index))).toBe(true);
      expect(Number.isFinite(position.getZ(index))).toBe(true);
      const length = Math.hypot(
        normal.getX(index),
        normal.getY(index),
        normal.getZ(index),
      );
      expect(length).toBeCloseTo(1, 5);
    }
  });

  it('places every cap vertex on one of the two orthogonal planes', () => {
    const index = geometry.getIndex()!;
    const position = geometry.getAttribute('position');
    const capGroup = geometry.groups[geometry.groups.length - 1];
    for (
      let offset = capGroup.start;
      offset < capGroup.start + capGroup.count;
      offset += 1
    ) {
      const vertexIndex = index.getX(offset);
      const x = position.getX(vertexIndex);
      const y = position.getY(vertexIndex);
      const z = position.getZ(vertexIndex);
      const onHorizontal = Math.abs(y) < 1e-6;
      const onVertical = Math.abs(x * direction.x + z * direction.z) < 1e-6;
      expect(onHorizontal || onVertical).toBe(true);
    }
  });

  it('contains outer, inner, and cap material groups', () => {
    expect(geometry.groups).toHaveLength(3);
    expect(geometry.groups.every((group) => group.count > 0)).toBe(true);
  });
});
