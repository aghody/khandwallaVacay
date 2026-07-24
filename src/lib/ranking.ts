import { addDays, eachDay, type ISODate } from './dates';

export interface DateRange {
  start: ISODate;
  end: ISODate;
}

export interface ParticipantAvailability {
  id: string;
  name: string;
  ranges: DateRange[];
}

export interface DayCount {
  date: ISODate;
  count: number;
}

export interface WindowResult {
  start: ISODate;
  end: ISODate;
  fullCount: number;
  partialCount: number;
  fullParticipantIds: string[];
  missingParticipantIds: string[];
}

export function participantCoversDay(
  p: ParticipantAvailability,
  day: ISODate,
): boolean {
  return p.ranges.some((r) => r.start <= day && day <= r.end);
}

export function dailyCounts(
  participants: ParticipantAvailability[],
  windowStart: ISODate,
  windowEnd: ISODate,
): DayCount[] {
  return eachDay(windowStart, windowEnd).map((date) => ({
    date,
    count: participants.filter((p) => participantCoversDay(p, date)).length,
  }));
}

export function findBestWindows(
  participants: ParticipantAvailability[],
  windowStart: ISODate,
  windowEnd: ISODate,
  lengthDays: number,
  topN: number,
): WindowResult[] {
  const results: WindowResult[] = [];
  let start = windowStart;

  while (true) {
    const end = addDays(start, lengthDays - 1);
    if (end > windowEnd) break;

    const days = eachDay(start, end);
    const full: string[] = [];
    const missing: string[] = [];
    let partial = 0;

    for (const p of participants) {
      const covered = days.filter((d) => participantCoversDay(p, d)).length;
      if (covered === days.length) {
        full.push(p.id);
      } else {
        missing.push(p.id);
        if (covered > 0) partial += 1;
      }
    }

    results.push({
      start,
      end,
      fullCount: full.length,
      partialCount: partial,
      fullParticipantIds: full,
      missingParticipantIds: missing,
    });

    start = addDays(start, 1);
  }

  results.sort(
    (a, b) =>
      b.fullCount - a.fullCount ||
      b.partialCount - a.partialCount ||
      (a.start < b.start ? -1 : 1),
  );

  return results.slice(0, topN);
}
