import * as THREE from 'three';
import type { GeologicalLayerModel } from '../layerModel';

interface GeologicalMaterial extends THREE.MeshStandardMaterial {
  userData: {
    shader?: THREE.WebGLProgramParametersWithUniforms;
    [key: string]: unknown;
  };
}

function glslColor(hex: string): string {
  const color = new THREE.Color(hex);
  return `vec3(${color.r.toFixed(6)}, ${color.g.toFixed(6)}, ${color.b.toFixed(6)})`;
}

export function createGeologicalMaterial(
  layer: GeologicalLayerModel,
  opacity: number,
  variant: 'shell' | 'cap' = 'shell',
  detail: 'full' | 'low' = 'full',
): GeologicalMaterial {
  const coreLayer = layer.id === 'outer-core' || layer.id === 'inner-core';
  const variantScale = variant === 'cap' ? (coreLayer ? 0.57 : 0.96) : 1;
  const capEmissionScale =
    variant === 'cap' ? (coreLayer ? 0.38 : 0.68) : 1;
  const transparent = opacity < 0.995;
  const material = new THREE.MeshStandardMaterial({
    color: layer.baseColor,
    roughness: layer.roughness,
    metalness: layer.id === 'outer-core' ? 0.12 : 0.015,
    transparent,
    opacity,
    depthWrite: opacity > 0.7,
    side: THREE.DoubleSide,
  }) as GeologicalMaterial;

  if (detail === 'low') {
    material.color.set(
      variant === 'cap' ? layer.mineralColor : layer.baseColor,
    );
    material.emissive.set(layer.thermalColor);
    material.emissiveIntensity =
      layer.id === 'outer-core'
        ? variant === 'cap'
          ? 0.34
          : 0.52
        : layer.id === 'inner-core'
          ? variant === 'cap'
            ? 0.42
            : 0.68
          : layer.emissiveStrength * (variant === 'cap' ? 0.16 : 0.1);
    material.customProgramCacheKey = () =>
      `lithosphere-geology-${layer.id}-${variant}-low-${opacity.toFixed(3)}`;
    return material;
  }

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGeoTime = { value: 0 };
    material.userData.shader = shader;
    shader.vertexShader = `
      varying vec3 vGeoObjectPosition;
      ${shader.vertexShader}
    `.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vGeoObjectPosition = position;`,
    );
    shader.fragmentShader = `
      uniform float uGeoTime;
      varying vec3 vGeoObjectPosition;

      float geoHash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float geoNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(geoHash(i), geoHash(i + vec3(1,0,0)), f.x),
              mix(geoHash(i + vec3(0,1,0)), geoHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(geoHash(i + vec3(0,0,1)), geoHash(i + vec3(1,0,1)), f.x),
              mix(geoHash(i + vec3(0,1,1)), geoHash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float geoFbm(vec3 p) {
        float value = 0.0;
        float amplitude = 0.54;
        mat3 rotation = mat3(
          0.00, 0.80, 0.60,
         -0.80, 0.36,-0.48,
         -0.60,-0.48, 0.64
        );
        for (int octave = 0; octave < 5; octave++) {
          value += geoNoise(p) * amplitude;
          p = rotation * p * 2.03 + 0.17;
          amplitude *= 0.5;
        }
        return value;
      }

      ${shader.fragmentShader}
    `
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float geoMotion = ${layer.id === 'outer-core' ? 'uGeoTime * 0.018' : layer.id === 'inner-core' ? 'uGeoTime * 0.006' : '0.0'};
         vec3 geoPosition = vGeoObjectPosition * ${layer.structureScale.toFixed(3)};
         vec3 geoWarp = vec3(
           geoFbm(geoPosition * 0.29 + geoMotion),
           geoFbm(geoPosition * 0.31 + 9.7 - geoMotion * 0.7),
           geoFbm(geoPosition * 0.27 - 4.3 + geoMotion * 0.5)
         );
         float geoBaseNoise = geoFbm(geoPosition + geoWarp * ${layer.id === 'outer-core' ? '2.35' : '0.92'});
         float geoDetail = geoFbm(geoPosition * ${layer.id === 'surface' ? '3.5' : '1.7'} + geoWarp);
         float geoMineral = smoothstep(0.25, 0.78, geoBaseNoise);
         float geoRidge = pow(clamp(1.0 - abs(geoDetail * 2.0 - 1.0), 0.0, 1.0), ${layer.id === 'surface' ? '10.0' : '4.5'});
         float geoHeat = smoothstep(${layer.id === 'outer-core' ? '0.43' : layer.id === 'inner-core' ? '0.58' : '0.66'}, 0.94, geoFbm(geoPosition * 0.48 + geoWarp * 1.4 + geoMotion));
         float geoCrackBasis = geoFbm(
           geoPosition * 2.85 +
           geoWarp * 0.58 +
           vec3(3.7, -1.9, 6.2)
         );
         float geoCrack = pow(
           clamp(1.0 - abs(geoCrackBasis * 2.0 - 1.0), 0.0, 1.0),
           ${layer.id === 'surface' ? '16.0' : '12.0'}
         );
         float geoMicro = geoFbm(geoPosition * 5.4 + geoWarp * 0.24);
         float geoRadial = length(vGeoObjectPosition);
         float geoInnerBoundary = abs(geoRadial - ${layer.displayInnerRadius.toFixed(6)});
         float geoOuterBoundary = abs(geoRadial - ${layer.displayOuterRadius.toFixed(6)});
         float geoContact = 1.0 - smoothstep(
           0.0015,
           ${layer.id === 'surface' ? '0.008' : '0.016'},
           min(geoInnerBoundary, geoOuterBoundary)
         );
         float geoStrata = 0.5 + 0.5 * sin(
           geoRadial * ${Math.max(38, layer.structureScale * 22).toFixed(2)} +
           geoBaseNoise * 7.5
         );
         float geoFlow = 0.5 + 0.5 * sin(
           atan(vGeoObjectPosition.z, vGeoObjectPosition.x) * 6.0 +
           geoRadial * 38.0 +
           geoBaseNoise * 13.0 -
           geoMotion * 8.0
         );
         float geoFilament = pow(geoFlow, 5.0);
         vec3 geoBaseColor = ${glslColor(layer.baseColor)};
         vec3 geoMineralColor = ${glslColor(layer.mineralColor)};
         vec3 geoThermalColor = ${glslColor(layer.thermalColor)};
         vec3 geoColor = mix(geoBaseColor, geoMineralColor, geoMineral * 0.78);
         geoColor *= 0.76 + geoDetail * 0.44;
         ${layer.id === 'surface' ? 'geoColor *= 1.0 - geoRidge * 0.48;' : 'geoColor = mix(geoColor, geoThermalColor, geoHeat * 0.38);'}
         ${layer.id === 'transition-zone' ? 'geoColor = mix(geoColor, geoMineralColor * 1.18, 0.24);' : ''}
         ${layer.id === 'outer-core' ? `geoColor = mix(geoColor, geoThermalColor, geoHeat * ${variant === 'cap' ? '0.48' : '0.78'});` : ''}
         ${layer.id === 'inner-core' ? `geoColor = mix(geoColor, geoThermalColor, smoothstep(0.48, 0.92, geoDetail) * ${variant === 'cap' ? '0.42' : '0.68'});` : ''}
         ${
           layer.id === 'outer-core'
             ? `geoColor = mix(
                  geoColor * (0.66 + geoMicro * 0.34),
                  geoThermalColor * 1.08,
                  geoFilament * ${variant === 'cap' ? '0.62' : '0.44'}
                );`
             : ''
         }
         ${
           layer.id === 'inner-core'
             ? `geoColor *= 0.82 + geoMicro * 0.34;
                geoColor = mix(
                  geoColor,
                  geoThermalColor,
                  smoothstep(0.64, 0.9, geoMicro) * ${variant === 'cap' ? '0.38' : '0.28'}
                );`
             : ''
         }
         ${
           variant === 'cap' && !coreLayer
             ? `geoColor *= 0.7 + geoDetail * 0.46;
                geoColor *= 0.84 + geoStrata * 0.2;
                geoColor *= 1.0 - geoCrack * ${layer.id === 'surface' ? '0.62' : '0.34'};
                geoColor *= 1.0 - geoContact * ${layer.id === 'surface' ? '0.34' : '0.22'};
                geoColor = mix(
                  geoColor,
                  geoThermalColor,
                  geoCrack * ${
                    layer.id === 'surface'
                      ? '0.04'
                      : layer.id === 'lower-mantle'
                        ? '0.38'
                        : layer.id === 'transition-zone'
                          ? '0.28'
                          : '0.18'
                  }
                );`
             : variant === 'cap'
               ? `geoColor *= 0.72 + geoDetail * 0.42;
                  geoColor *= 0.9 + geoStrata * 0.15;
                  geoColor *= 1.0 - geoContact * 0.15;
                  geoColor = mix(geoColor, geoBaseColor * 0.74, geoCrack * 0.18);`
               : ''
         }
         geoColor *= ${variantScale.toFixed(3)};
         diffuseColor.rgb = geoColor;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = clamp(
           roughnessFactor +
             (geoDetail - 0.5) * ${layer.id === 'outer-core' ? '0.18' : '0.28'} +
             geoCrack * ${variant === 'cap' && !coreLayer ? '0.16' : '0.03'},
           0.28,
           1.0
         );`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance += geoColor * ${
           layer.id === 'surface'
             ? '0.025'
             : layer.id === 'upper-mantle'
               ? '0.055'
               : layer.id === 'transition-zone'
                 ? '0.075'
                 : layer.id === 'lower-mantle'
                   ? '0.105'
                   : layer.id === 'outer-core'
                     ? '0.34'
                     : '0.5'
         };
         totalEmissiveRadiance += ${glslColor(layer.thermalColor)} *
           geoHeat * ${(layer.emissiveStrength * capEmissionScale).toFixed(3)};
         ${layer.id === 'outer-core' ? `totalEmissiveRadiance += ${glslColor(layer.thermalColor)} * geoRidge * 0.16;` : ''}
         ${layer.id === 'inner-core' ? `totalEmissiveRadiance += ${glslColor(layer.thermalColor)} * geoRidge * 0.34;` : ''}`,
      );
    if (variant === 'cap' && coreLayer) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
         gl_FragColor.rgb *= ${
           layer.id === 'outer-core'
             ? 'vec3(0.96, 0.58, 0.34)'
             : 'vec3(1.0, 0.76, 0.54)'
         };`,
      );
    }
  };
  material.customProgramCacheKey = () =>
    `lithosphere-geology-${layer.id}-${variant}-full-${opacity.toFixed(3)}`;
  return material;
}

export function updateGeologicalMaterialTime(
  material: GeologicalMaterial,
  elapsedSeconds: number,
) {
  const shader = material.userData.shader;
  if (shader?.uniforms.uGeoTime) shader.uniforms.uGeoTime.value = elapsedSeconds;
}

export function createEarthSurfaceMaterial(
  texture: THREE.Texture,
  opacity: number,
  reliefTexture: THREE.Texture = texture,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    bumpMap: reliefTexture,
    bumpScale: 0.0024,
    color: '#ffffff',
    emissive: '#d8e2df',
    emissiveMap: texture,
    emissiveIntensity: 0.145,
    roughness: 0.72,
    metalness: 0.01,
    transparent: opacity < 0.995,
    opacity,
    depthWrite: opacity > 0.72,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float surfaceBlueLead = diffuseColor.b - diffuseColor.r * 0.62 - diffuseColor.g * 0.12;
         float surfaceOcean = smoothstep(-0.008, 0.085, surfaceBlueLead);
         float surfaceLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
         diffuseColor.rgb = mix(
           diffuseColor.rgb * (1.12 + surfaceLuma * 0.28),
           diffuseColor.rgb * vec3(0.91, 1.06, 1.18),
           surfaceOcean * 0.32
         );
         vec3 liftedOcean = max(
           diffuseColor.rgb * vec3(1.02, 1.16, 1.34),
           vec3(0.018, 0.042, 0.072)
         );
         diffuseColor.rgb = mix(
           diffuseColor.rgb,
           liftedOcean,
           surfaceOcean * 0.68
         );`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = mix(0.88, 0.3, surfaceOcean);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance +=
           vec3(0.018, 0.045, 0.074) * surfaceOcean;`,
      );
  };
  material.customProgramCacheKey = () =>
    `lithosphere-surface-${opacity.toFixed(3)}`;
  return material;
}

export function createCloudMaterial(
  texture: THREE.Texture,
  opacity: number,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: texture,
    alphaMap: texture,
    alphaTest: 0.045,
    color: '#e9f1ef',
    emissive: '#293639',
    emissiveIntensity: 0.08,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createAtmosphereMaterial(
  cutEnabled: boolean,
  cutDirection: THREE.Vector3,
  opacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#67c7e9') },
      uCutDirection: {
        value: new THREE.Vector2(cutDirection.x, cutDirection.z).normalize(),
      },
      uCutEnabled: { value: cutEnabled ? 1 : 0 },
      uOpacity: { value: opacity },
      uSunDirection: { value: new THREE.Vector3(-0.65, 0.42, 0.63).normalize() },
    },
    vertexShader: `
      varying vec3 vAtmosphereWorldNormal;
      varying vec3 vAtmosphereWorldPosition;
      varying vec3 vAtmosphereLocalPosition;
      void main() {
        vAtmosphereLocalPosition = position;
        vAtmosphereWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vAtmosphereWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec2 uCutDirection;
      uniform float uCutEnabled;
      uniform float uOpacity;
      uniform vec3 uSunDirection;
      varying vec3 vAtmosphereWorldNormal;
      varying vec3 vAtmosphereWorldPosition;
      varying vec3 vAtmosphereLocalPosition;
      void main() {
        if (
          uCutEnabled > 0.5 &&
          dot(vAtmosphereLocalPosition.xz, uCutDirection) > 0.0 &&
          vAtmosphereLocalPosition.y > 0.0
        ) discard;
        vec3 normal = normalize(vAtmosphereWorldNormal);
        vec3 viewDirection = normalize(cameraPosition - vAtmosphereWorldPosition);
        float limb = pow(clamp(1.0 - abs(dot(normal, viewDirection)), 0.0, 1.0), 5.6);
        float daylight = 0.42 + 0.58 * smoothstep(-0.25, 0.72, dot(normal, uSunDirection));
        float alpha = limb * daylight * uOpacity;
        gl_FragColor = vec4(uColor * (0.72 + daylight * 0.32), alpha);
      }
    `,
  });
}
