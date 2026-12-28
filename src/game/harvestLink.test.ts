import { describe, expect, it } from 'vitest';
import { harvestLink } from './harvestLink';

describe('the Harvest Fires development link', () => {
  it('opens a level of the chapter in a development build only, Classic unless 3D is asked for', () => {
    expect(harvestLink('?harvest=116', true)).toMatchObject({ level: { id: 116, map: 'meadow' }, view: 'classic' });
    expect(harvestLink('?harvest=125&view=3d', true)).toMatchObject({ level: { id: 125, map: 'pass' }, view: '3d' });
    expect(harvestLink('?harvest=116', false)).toBeUndefined();
    expect(harvestLink('?harvest=66', true)).toBeUndefined();
    expect(harvestLink('', true)).toBeUndefined();
  });
});
