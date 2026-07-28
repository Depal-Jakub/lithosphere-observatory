import * as THREE from 'three';

export interface CutawayShellOptions {
  radialSegments?: number;
  verticalSegments?: number;
}

interface GeometryWriter {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const UP = new THREE.Vector3(0, 1, 0);

export function createQuarterCutShellGeometry(
  innerRadius: number,
  outerRadius: number,
  cutDirection: THREE.Vector3,
  options: CutawayShellOptions = {},
): THREE.BufferGeometry {
  if (!Number.isFinite(innerRadius) || !Number.isFinite(outerRadius)) {
    throw new Error('Cutaway shell radii must be finite.');
  }
  if (innerRadius < 0 || outerRadius <= 0 || innerRadius >= outerRadius) {
    throw new Error('Cutaway shell requires 0 <= inner radius < outer radius.');
  }

  const radialSegments = Math.max(16, options.radialSegments ?? 96);
  const verticalSegments = Math.max(8, options.verticalSegments ?? 40);
  const direction = cutDirection.clone().setY(0).normalize();
  const tangent = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
  const writer: GeometryWriter = { positions: [], normals: [], uvs: [], indices: [] };
  const geometry = new THREE.BufferGeometry();

  const outerStart = writer.indices.length;
  appendSphericalPatch(
    writer,
    outerRadius,
    -Math.PI / 2,
    0,
    -Math.PI,
    Math.PI,
    verticalSegments,
    radialSegments,
    false,
    tangent,
    direction,
  );
  appendSphericalPatch(
    writer,
    outerRadius,
    0,
    Math.PI / 2,
    -Math.PI,
    0,
    verticalSegments,
    Math.ceil(radialSegments / 2),
    false,
    tangent,
    direction,
  );
  const outerCount = writer.indices.length - outerStart;

  const innerStart = writer.indices.length;
  if (innerRadius > 1e-6) {
    appendSphericalPatch(
      writer,
      innerRadius,
      -Math.PI / 2,
      0,
      -Math.PI,
      Math.PI,
      verticalSegments,
      radialSegments,
      true,
      tangent,
      direction,
    );
    appendSphericalPatch(
      writer,
      innerRadius,
      0,
      Math.PI / 2,
      -Math.PI,
      0,
      verticalSegments,
      Math.ceil(radialSegments / 2),
      true,
      tangent,
      direction,
    );
  }
  const innerCount = writer.indices.length - innerStart;

  const capStart = writer.indices.length;
  appendCap(
    writer,
    innerRadius,
    outerRadius,
    'horizontal',
    Math.ceil(radialSegments / 2),
    tangent,
    direction,
  );
  appendCap(
    writer,
    innerRadius,
    outerRadius,
    'vertical',
    Math.ceil(radialSegments / 2),
    tangent,
    direction,
  );
  const capCount = writer.indices.length - capStart;

  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(writer.positions, 3),
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(writer.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(writer.uvs, 2));
  geometry.setIndex(writer.indices);
  geometry.addGroup(outerStart, outerCount, 0);
  if (innerCount > 0) geometry.addGroup(innerStart, innerCount, 1);
  geometry.addGroup(capStart, capCount, 2);
  geometry.computeBoundingSphere();
  geometry.userData.cutaway = {
    innerRadius,
    outerRadius,
    capPlanes: ['horizontal-y=0', 'vertical-cut-direction=0'],
  };
  return geometry;
}

function appendSphericalPatch(
  writer: GeometryWriter,
  radius: number,
  latitudeStart: number,
  latitudeEnd: number,
  azimuthStart: number,
  azimuthEnd: number,
  latitudeSegments: number,
  azimuthSegments: number,
  inward: boolean,
  tangent: THREE.Vector3,
  direction: THREE.Vector3,
) {
  for (let latIndex = 0; latIndex < latitudeSegments; latIndex += 1) {
    const lat0 =
      latitudeStart + ((latitudeEnd - latitudeStart) * latIndex) / latitudeSegments;
    const lat1 =
      latitudeStart +
      ((latitudeEnd - latitudeStart) * (latIndex + 1)) / latitudeSegments;
    for (let azimuthIndex = 0; azimuthIndex < azimuthSegments; azimuthIndex += 1) {
      const az0 =
        azimuthStart +
        ((azimuthEnd - azimuthStart) * azimuthIndex) / azimuthSegments;
      const az1 =
        azimuthStart +
        ((azimuthEnd - azimuthStart) * (azimuthIndex + 1)) / azimuthSegments;
      const unitPoints = [
        localSpherePoint(lat0, az0, tangent, direction),
        localSpherePoint(lat1, az0, tangent, direction),
        localSpherePoint(lat1, az1, tangent, direction),
        localSpherePoint(lat0, az1, tangent, direction),
      ];
      const uvs = unwrapQuadUvs(unitPoints.map(equirectangularUv));
      const base = writer.positions.length / 3;
      unitPoints.forEach((unit, index) => {
        const normal = inward ? unit.clone().multiplyScalar(-1) : unit;
        const point = unit.clone().multiplyScalar(radius);
        writer.positions.push(point.x, point.y, point.z);
        writer.normals.push(normal.x, normal.y, normal.z);
        writer.uvs.push(uvs[index][0], uvs[index][1]);
      });
      if (inward) {
        writer.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
      } else {
        writer.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
}

function localSpherePoint(
  latitude: number,
  azimuth: number,
  tangent: THREE.Vector3,
  direction: THREE.Vector3,
): THREE.Vector3 {
  const horizontal = Math.cos(latitude);
  return tangent
    .clone()
    .multiplyScalar(horizontal * Math.cos(azimuth))
    .addScaledVector(UP, Math.sin(latitude))
    .addScaledVector(direction, horizontal * Math.sin(azimuth))
    .normalize();
}

function equirectangularUv(point: THREE.Vector3): [number, number] {
  const longitude = Math.atan2(point.x, point.z);
  const latitude = Math.asin(THREE.MathUtils.clamp(point.y, -1, 1));
  return [0.5 + longitude / (Math.PI * 2), 0.5 + latitude / Math.PI];
}

function unwrapQuadUvs(uvs: Array<[number, number]>): Array<[number, number]> {
  const values = uvs.map(([u]) => u);
  if (Math.max(...values) - Math.min(...values) <= 0.5) return uvs;
  return uvs.map(([u, v]) => [u < 0.5 ? u + 1 : u, v]);
}

function appendCap(
  writer: GeometryWriter,
  innerRadius: number,
  outerRadius: number,
  face: 'horizontal' | 'vertical',
  arcSegments: number,
  tangent: THREE.Vector3,
  direction: THREE.Vector3,
) {
  const radialSteps = Math.max(1, Math.ceil((outerRadius - innerRadius) * 32));
  const normal = face === 'horizontal' ? UP : direction;
  for (let radialIndex = 0; radialIndex < radialSteps; radialIndex += 1) {
    const radius0 =
      innerRadius + ((outerRadius - innerRadius) * radialIndex) / radialSteps;
    const radius1 =
      innerRadius + ((outerRadius - innerRadius) * (radialIndex + 1)) / radialSteps;
    for (let arcIndex = 0; arcIndex < arcSegments; arcIndex += 1) {
      const angle0 = (arcIndex / arcSegments) * Math.PI;
      const angle1 = ((arcIndex + 1) / arcSegments) * Math.PI;
      const points =
        face === 'horizontal'
          ? [
              horizontalCapPoint(radius0, angle0, tangent, direction),
              horizontalCapPoint(radius1, angle0, tangent, direction),
              horizontalCapPoint(radius1, angle1, tangent, direction),
              horizontalCapPoint(radius0, angle1, tangent, direction),
            ]
          : [
              verticalCapPoint(radius0, angle0, tangent),
              verticalCapPoint(radius0, angle1, tangent),
              verticalCapPoint(radius1, angle1, tangent),
              verticalCapPoint(radius1, angle0, tangent),
            ];
      const base = writer.positions.length / 3;
      points.forEach((point) => {
        writer.positions.push(point.x, point.y, point.z);
        writer.normals.push(normal.x, normal.y, normal.z);
        writer.uvs.push(
          0.5 + point.dot(tangent) / (outerRadius * 2),
          face === 'horizontal'
            ? 0.5 + point.dot(direction) / (outerRadius * 2)
            : point.y / Math.max(outerRadius, 1e-6),
        );
      });
      writer.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
}

function horizontalCapPoint(
  radius: number,
  angle: number,
  tangent: THREE.Vector3,
  direction: THREE.Vector3,
): THREE.Vector3 {
  return tangent
    .clone()
    .multiplyScalar(radius * Math.cos(angle))
    .addScaledVector(direction, radius * Math.sin(angle));
}

function verticalCapPoint(
  radius: number,
  angle: number,
  tangent: THREE.Vector3,
): THREE.Vector3 {
  return tangent
    .clone()
    .multiplyScalar(radius * Math.cos(angle))
    .addScaledVector(UP, radius * Math.sin(angle));
}

export function cutawayBoundaryArcPoints(
  radius: number,
  face: 'horizontal' | 'vertical',
  cutDirection: THREE.Vector3,
  segments = 96,
): [number, number, number][] {
  const direction = cutDirection.clone().setY(0).normalize();
  const tangent = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = (index / segments) * Math.PI;
    const point =
      face === 'horizontal'
        ? horizontalCapPoint(radius, angle, tangent, direction)
        : verticalCapPoint(radius, angle, tangent);
    return [point.x, point.y, point.z];
  });
}
