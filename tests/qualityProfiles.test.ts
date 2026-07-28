import { describe, expect, it } from 'vitest';
import { resolveQualityProfile } from '../src/scene/renderer/qualityProfiles';

describe('renderer quality profiles', () => {
  it('selects explicit profiles deterministically', () => {
    expect(resolveQualityProfile('low').id).toBe('low');
    expect(resolveQualityProfile('balanced').id).toBe('balanced');
    expect(resolveQualityProfile('high').id).toBe('high');
  });

  it('keeps low quality geometric rather than image-based', () => {
    const low = resolveQualityProfile('low');
    expect(low.radialSegments).toBeGreaterThanOrEqual(48);
    expect(low.verticalSegments).toBeGreaterThanOrEqual(20);
    expect(low.surfaceTexture).toMatch(/blue-marble/);
  });
});
