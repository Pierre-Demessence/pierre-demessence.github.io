import { describe, expect, it } from 'vitest';

import { duration, experience, period } from './experience';

const job = (from: string, to: string) => ({ ...experience[0], from, to });

describe('job dates', () => {
  it('shows the first and last month', () => {
    expect(period(job('2017-10', '2025-02'))).toBe('Oct 2017 – Feb 2025');
  });

  it('counts months below a year, then whole years', () => {
    expect(duration(job('2025-03', '2025-09'))).toBe('6 months');
    expect(duration(job('2024-01', '2024-02'))).toBe('1 month');
    expect(duration(job('2016-10', '2017-10'))).toBe('1 year');
    expect(duration(job('2017-10', '2025-02'))).toBe('7 years');
  });

  it('lists the jobs from the latest to the oldest', () => {
    const starts = experience.map(({ from }) => from);
    expect(starts).toEqual([...starts].sort().reverse());
  });
});
