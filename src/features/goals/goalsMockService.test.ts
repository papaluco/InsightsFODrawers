import { describe, expect, it } from 'vitest';
import { getGoal, getGoals, GoalsServiceError } from './goalsMockService';

const fast = { delayMs: 0 };

describe('goalsMockService', () => {
  it('returns the goals for a school year', async () => {
    expect((await getGoals(2026, fast)).map(g => g.id)).toHaveLength(14);
    expect((await getGoals(2025, fast)).map(g => g.id)).toEqual(['G14', 'G15']);
    expect((await getGoals(2027, fast)).map(g => g.id)).toEqual(['G16']);
  });

  it('returns copies, so callers cannot change the catalog', async () => {
    const [first] = await getGoals(2026, fast);
    first.state = 'cancelled';
    expect((await getGoal(first.id, fast))?.state).not.toBe('cancelled');
  });

  it('returns one goal by id, or null', async () => {
    expect((await getGoal('G8', fast))?.isRevised).toBe(true);
    expect(await getGoal('nope', fast)).toBeNull();
  });

  it('can simulate the empty and error states (prototype only)', async () => {
    expect(await getGoals(2026, { ...fast, simulateState: 'empty' })).toEqual([]);
    await expect(getGoals(2026, { ...fast, simulateState: 'error' })).rejects.toBeInstanceOf(GoalsServiceError);
  });
});
