import type { CameraPreset } from '../../types';

export interface CameraPresetDefinition {
  position: [number, number, number];
  target: [number, number, number];
  transitionSeconds: number;
  easing: 'smooth' | 'precise';
}

export const CAMERA_PRESETS: Record<CameraPreset, CameraPresetDefinition> = {
  overview: {
    position: [-2.62, 0.34, 2.82],
    target: [0, -0.02, 0],
    transitionSeconds: 0.9,
    easing: 'smooth',
  },
  cutaway: {
    position: [-2.42, 0.5, 2.62],
    target: [0.02, -0.035, 0],
    transitionSeconds: 0.95,
    easing: 'smooth',
  },
  exploded: {
    position: [-0.45, 0.44, 5.35],
    target: [0.08, -0.03, 0],
    transitionSeconds: 1.15,
    easing: 'smooth',
  },
  earthquake: {
    position: [-2.36, 0.28, 2.54],
    target: [-0.08, -0.04, 0],
    transitionSeconds: 0.8,
    easing: 'precise',
  },
  borehole: {
    position: [-2.65, 0.18, 2.36],
    target: [-0.2, -0.08, 0.06],
    transitionSeconds: 0.85,
    easing: 'precise',
  },
  transect: {
    position: [-2.18, 1.18, 2.52],
    target: [0, -0.12, 0],
    transitionSeconds: 0.9,
    easing: 'smooth',
  },
  observatory: {
    position: [0.3, 0.42, 0.73],
    target: [0, -0.03, 0],
    transitionSeconds: 1.1,
    easing: 'smooth',
  },
};
