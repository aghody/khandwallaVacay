import { describe, it, expect } from 'vitest';
import { addDays, eachDay, daysBetween } from '../src/lib/dates';

describe('addDays', () => {
  it('adds days within a month', () => {
    expect(addDays('2027-06-01', 5)).toBe('2027-06-06');
  });
  it('rolls over month boundaries', () => {
    expect(addDays('2027-06-30', 1)).toBe('2027-07-01');
  });
  it('subtracts with negatives', () => {
    expect(addDays('2027-07-01', -1)).toBe('2027-06-30');
  });
});

describe('eachDay', () => {
  it('is inclusive of both ends', () => {
    expect(eachDay('2027-06-01', '2027-06-03')).toEqual([
      '2027-06-01', '2027-06-02', '2027-06-03',
    ]);
  });
  it('returns a single day when start === end', () => {
    expect(eachDay('2027-06-01', '2027-06-01')).toEqual(['2027-06-01']);
  });
});

describe('daysBetween', () => {
  it('counts inclusive-to-exclusive day span', () => {
    expect(daysBetween('2027-06-01', '2027-06-08')).toBe(7);
  });
});
