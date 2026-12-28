import { describe, expect, it } from 'vitest';

import { experience, period } from './experience';

const job = (from: string, to: string) => ({ ...experience[0], from, to });

describe('job dates', () => {
  it('shows the first and last month', () => {
    expect(period(job('2017-10', '2025-02'))).toBe('Oct 2017 – Feb 2025');
  });

  it('lists the jobs from the latest to the oldest', () => {
    const starts = experience.map(({ from }) => from);
    expect(starts).toEqual([...starts].sort().reverse());
  });
});
