import { describe, it, expect } from 'vitest';
import {
  participantCoversDay,
  dailyCounts,
  findBestWindows,
  type ParticipantAvailability,
} from '../src/lib/ranking';

const people: ParticipantAvailability[] = [
  { id: 'a', name: 'A', ranges: [{ start: '2027-06-01', end: '2027-06-10' }] },
  { id: 'b', name: 'B', ranges: [{ start: '2027-06-05', end: '2027-06-15' }] },
  { id: 'c', name: 'C', ranges: [] }, // non-responder
];

describe('participantCoversDay', () => {
  it('true inside an inclusive range', () => {
    expect(participantCoversDay(people[0], '2027-06-10')).toBe(true);
  });
  it('false outside', () => {
    expect(participantCoversDay(people[0], '2027-06-11')).toBe(false);
  });
});

describe('dailyCounts', () => {
  it('counts overlapping participants per day', () => {
    const counts = dailyCounts(people, '2027-06-04', '2027-06-06');
    expect(counts).toEqual([
      { date: '2027-06-04', count: 1 },
      { date: '2027-06-05', count: 2 },
      { date: '2027-06-06', count: 2 },
    ]);
  });
});

describe('findBestWindows', () => {
  it('ranks by full availability, then partial, then earliest', () => {
    const res = findBestWindows(people, '2027-06-01', '2027-06-15', 3, 3);
    const top = res[0];
    expect(top.fullCount).toBe(2);
    expect(top.fullParticipantIds.sort()).toEqual(['a', 'b']);
    expect(top.missingParticipantIds).toContain('c');
  });

  it('does not emit windows that run past windowEnd', () => {
    const res = findBestWindows(people, '2027-06-01', '2027-06-03', 3, 10);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ start: '2027-06-01', end: '2027-06-03' });
  });

  it('counts a partially-available participant in partialCount, not fullCount', () => {
    const res2 = findBestWindows(people, '2027-06-09', '2027-06-11', 3, 1);
    const w2 = res2[0];
    expect(w2.fullParticipantIds).toContain('b');
    expect(w2.fullParticipantIds).not.toContain('a');
    expect(w2.partialCount).toBeGreaterThanOrEqual(1);
  });
});
