import type { DayCount } from '@/lib/ranking';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function shade(count: number, max: number): string {
  if (count === 0 || max === 0) return 'bg-gray-100';
  const ratio = count / max;
  if (ratio > 0.8) return 'bg-green-700 text-white';
  if (ratio > 0.6) return 'bg-green-600 text-white';
  if (ratio > 0.4) return 'bg-green-400';
  if (ratio > 0.2) return 'bg-green-200';
  return 'bg-green-100';
}

export function Heatmap({ counts }: { counts: DayCount[] }) {
  const max = counts.reduce((m, c) => Math.max(m, c.count), 0);
  const months = counts.reduce<Record<string, DayCount[]>>((acc, c) => {
    const key = c.date.slice(0, 7);
    (acc[key] ??= []).push(c);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {Object.entries(months).map(([month, days]) => (
        <div key={month}>
          <h3 className="mb-2 font-semibold">{month}</h3>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((w, i) => (
              <div key={i} className="text-center text-xs font-medium text-gray-400">
                {w}
              </div>
            ))}
            {Array.from({ length: weekdayIndex(days[0].date) }).map((_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {days.map((c) => (
              <div
                key={c.date}
                title={`${c.date}: ${c.count} available`}
                className={`flex aspect-square items-center justify-center rounded text-xs ${shade(c.count, max)}`}
              >
                {c.count}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
