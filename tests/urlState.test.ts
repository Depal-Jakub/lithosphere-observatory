import { describe, expect, it } from 'vitest';
import { parseUrlState, serializeUrlState } from '../src/utils/urlState';

describe('URL state', () => {
  it('serializes and parses shareable state', () => {
    const hash = serializeUrlState({ mode: 'seismic', range: '7d', magnitude: 4.4, selected: 'us700000aa' });
    expect(parseUrlState(hash)).toEqual({
      mode: 'seismic',
      range: '7d',
      magnitude: 4.4,
      selected: 'us700000aa',
    });
  });

  it('ignores invalid mode values', () => {
    expect(parseUrlState('#mode=admin&range=24h')).toEqual({ range: '24h' });
  });

  it('preserves one-hour and six-hour ranges', () => {
    expect(parseUrlState('#range=1h')).toEqual({ range: '1h' });
    expect(parseUrlState('#range=6h')).toEqual({ range: '6h' });
  });
});
