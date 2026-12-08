import { describe, expect, it } from 'vitest';
import { getLevel, nextLevel, WORLDS } from '@/levels/worlds';
import { readRelayBridge } from '@/levels/relayBridge';
import { validateLevel } from '@/utils/validateLevel';

describe('Fogbound Ruins level data', () => {
  const level = getLevel('1-3')!;

  it('registers Fogbound Ruins after Storm Circuit with valid relays and one exit', () => {
    expect(WORLDS[0].levels.map(({ id }) => id)).toEqual(['1-1', '1-2', '1-3', '1-4']);
    expect(nextLevel('1-2')).toBe(level);
    expect(level.name).toBe('Fogbound Ruins');
    expect(level.objects?.filter(({ type }) => type === 'relay.pad')).toHaveLength(5);
    expect(level.objects?.filter(({ type }) => type === 'goal')).toHaveLength(1);
    expect(validateLevel(level)).toEqual({ errors: [], warnings: [] });
  });

  it('accepts the PR #1 relay contract without a circuit', () => {
    expect(readRelayBridge({ bridgeX: 6, bridgeY: 15, bridgeLength: 8 })).toEqual({
      bridgeX: 6,
      bridgeY: 15,
      bridgeLength: 8,
      circuit: undefined,
    });
  });

  it.each([
    [{ bridgeX: -1 }, 'needs non-negative integer'],
    [{ bridgeY: 1.5 }, 'needs non-negative integer'],
    [{ bridgeLength: 0 }, 'needs non-negative integer'],
    [{ bridgeLength: '8' }, 'needs non-negative integer'],
    [{ circuit: 'C' }, 'optional circuit A or B'],
    [{ bridgeLength: 400 }, 'outside the map'],
    [{ bridgeY: 19 }, 'outside the map'],
  ])('rejects an invalid bridge spec %j', (overrides, error) => {
    const objects = level.objects!.map((object, index) =>
      index === 0 ? { ...object, ...overrides } : object,
    );
    expect(validateLevel({ ...level, objects }).errors).toEqual([expect.stringContaining(error)]);
  });
});
