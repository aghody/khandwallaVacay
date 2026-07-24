export type ISODate = string; // 'YYYY-MM-DD'

function toUTC(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(date: ISODate, n: number): ISODate {
  const dt = new Date(toUTC(date));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const days: ISODate[] = [];
  let cur = start;
  while (cur <= end) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}

export function daysBetween(start: ISODate, end: ISODate): number {
  return Math.round((toUTC(end) - toUTC(start)) / 86_400_000);
}
