import type { QualityMode } from '../../types';
import { publicAsset } from '../../utils/publicAsset';

export interface QualityProfile {
  id: 'low' | 'balanced' | 'high';
  maxDpr: number;
  radialSegments: number;
  verticalSegments: number;
  surfaceTexture: string;
  reliefTexture: string;
  cloudTexture: string;
  cloudOpacity: number;
  atmosphereSegments: [number, number];
  starCount: number;
  volumeDetail: number;
}

export const QUALITY_PROFILES: Record<QualityProfile['id'], QualityProfile> = {
  low: {
    id: 'low',
    maxDpr: 1,
    radialSegments: 56,
    verticalSegments: 24,
    surfaceTexture: publicAsset('assets/nasa-blue-marble-1024.jpg'),
    reliefTexture: publicAsset('assets/gebco-2024-relief-2048.jpg'),
    cloudTexture: publicAsset('assets/nasa-clouds-1024.jpg'),
    cloudOpacity: 0.2,
    atmosphereSegments: [56, 28],
    starCount: 260,
    volumeDetail: 1,
  },
  balanced: {
    id: 'balanced',
    maxDpr: 1.45,
    radialSegments: 96,
    verticalSegments: 40,
    surfaceTexture: publicAsset('assets/nasa-blue-marble-5400.jpg'),
    reliefTexture: publicAsset('assets/gebco-2024-relief-2048.jpg'),
    cloudTexture: publicAsset('assets/nasa-clouds-2048.jpg'),
    cloudOpacity: 0.27,
    atmosphereSegments: [96, 48],
    starCount: 520,
    volumeDetail: 2,
  },
  high: {
    id: 'high',
    maxDpr: 1.8,
    radialSegments: 144,
    verticalSegments: 60,
    surfaceTexture: publicAsset('assets/nasa-blue-marble-5400.jpg'),
    reliefTexture: publicAsset('assets/gebco-2024-relief-2048.jpg'),
    cloudTexture: publicAsset('assets/nasa-clouds-2048.jpg'),
    cloudOpacity: 0.32,
    atmosphereSegments: [144, 72],
    starCount: 760,
    volumeDetail: 2,
  },
};

export function resolveQualityProfile(
  quality: QualityMode,
  devicePixelRatio = 1,
): QualityProfile {
  if (quality === 'high') return QUALITY_PROFILES.high;
  if (quality === 'low') return QUALITY_PROFILES.low;
  if (quality === 'balanced') return QUALITY_PROFILES.balanced;
  return devicePixelRatio > 1.6 ? QUALITY_PROFILES.balanced : QUALITY_PROFILES.high;
}
