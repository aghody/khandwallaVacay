import type { WindowResult } from '@/lib/ranking';

export function BestWindows({
  windows,
  total,
  nameById,
}: {
  windows: WindowResult[];
  total: number;
  nameById: Record<string, string>;
}) {
  const medals = ['🥇', '🥈', '🥉'];
  return (
    <ol className="space-y-3">
      {windows.map((w, i) => (
        <li key={w.start} className="rounded border p-3">
          <div className="font-semibold">
            {medals[i] ?? `#${i + 1}`} {w.start} → {w.end}
          </div>
          <div className="text-sm">
            {w.fullCount} of {total} available
            {w.partialCount > 0 && ` (+${w.partialCount} partly)`}
          </div>
          {w.missingParticipantIds.length > 0 && (
            <div className="mt-1 text-sm text-gray-600">
              Missing: {w.missingParticipantIds.map((id) => nameById[id]).join(', ')}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
