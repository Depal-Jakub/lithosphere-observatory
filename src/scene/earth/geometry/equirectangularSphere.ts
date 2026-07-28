import * as THREE from 'three';

const LONGITUDE_U_OFFSET = 0.25;

export function createEquirectangularSphereGeometry(
  radius: number,
  widthSegments: number,
  heightSegments: number,
): THREE.SphereGeometry {
  const geometry = new THREE.SphereGeometry(
    radius,
    widthSegments,
    heightSegments,
  );
  const uv = geometry.getAttribute('uv');

  for (let index = 0; index < uv.count; index += 1) {
    uv.setX(index, uv.getX(index) + LONGITUDE_U_OFFSET);
  }

  uv.needsUpdate = true;
  geometry.userData.longitudeConvention = 'atan2(x,z)';
  return geometry;
}
