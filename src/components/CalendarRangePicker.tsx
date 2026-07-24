'use client';

import { useState } from 'react';
import { eachDay, type ISODate } from '@/lib/dates';
import { addRange, removeRange } from '@/actions/availability';

interface ExistingRange {
  id: string;
  start: ISODate;
  end: ISODate;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function weekdayIndex(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day)).getUTCDay();
}

export function CalendarRangePicker({
  editToken,
  windowStart,
  windowEnd,
  existing,
}: {
  editToken: string;
  windowStart: ISODate;
  windowEnd: ISODate;
  existing: ExistingRange[];
}) {
  const [pendingStart, setPendingStart] = useState<ISODate | null>(null);
  const days = eachDay(windowStart, windowEnd);

  const coveredByExisting = (d: ISODate) =>
    existing.some((r) => r.start <= d && d <= r.end);

  async function onDayTap(d: ISODate) {
    if (!pendingStart) {
      setPendingStart(d);
      return;
    }
    await addRange(editToken, pendingStart, d);
    setPendingStart(null);
  }

  // Group days by 'YYYY-MM' for a month-by-month layout.
  const months = days.reduce<Record<string, ISODate[]>>((acc, d) => {
    const key = d.slice(0, 7);
    (acc[key] ??= []).push(d);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        {pendingStart
          ? `Start ${pendingStart} — now tap the last day you're available.`
          : 'Tap the first day you’re available, then the last day.'}
      </p>

      {Object.entries(months).map(([month, monthDays]) => (
        <div key={month}>
          <h3 className="mb-2 font-semibold">{month}</h3>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((w, i) => (
              <div key={i} className="text-center text-xs font-medium text-gray-400">
                {w}
              </div>
            ))}
            {Array.from({ length: weekdayIndex(monthDays[0]) }).map((_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {monthDays.map((d) => {
              const on = coveredByExisting(d);
              const isPending = d === pendingStart;
              return (
                <button
                  key={d}
                  onClick={() => onDayTap(d)}
                  className={[
                    'aspect-square rounded text-sm',
                    on ? 'bg-green-500 text-white' : 'bg-gray-100',
                    isPending ? 'ring-2 ring-black' : '',
                  ].join(' ')}
                >
                  {Number(d.slice(8, 10))}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div>
        <h3 className="mb-2 font-semibold">Your available ranges</h3>
        {existing.length === 0 && (
          <p className="text-sm text-gray-500">None yet.</p>
        )}
        <ul className="space-y-2">
          {existing.map((r) => (
            <li key={r.id} className="flex items-center justify-between rounded border p-2">
              <span>{r.start} → {r.end}</span>
              <button
                onClick={() => removeRange(editToken, r.id)}
                className="text-sm text-red-600"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
