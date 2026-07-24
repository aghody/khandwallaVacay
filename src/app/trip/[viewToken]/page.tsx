import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { dailyCounts, findBestWindows, type ParticipantAvailability } from '@/lib/ranking';
import { Heatmap } from '@/components/Heatmap';
import { BestWindows } from '@/components/BestWindows';

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default async function DashboardPage({
  params,
}: {
  params: { viewToken: string };
}) {
  const trip = await prisma.trip.findUnique({
    where: { viewToken: params.viewToken },
    include: { participants: { include: { ranges: true } } },
  });

  if (!trip) notFound();

  const windowStart = iso(trip.windowStart);
  const windowEnd = iso(trip.windowEnd);

  const participants: ParticipantAvailability[] = trip.participants.map((p) => ({
    id: p.id,
    name: p.displayName,
    ranges: p.ranges.map((r) => ({ start: iso(r.startDate), end: iso(r.endDate) })),
  }));

  const nameById = Object.fromEntries(participants.map((p) => [p.id, p.name]));
  const counts = dailyCounts(participants, windowStart, windowEnd);
  const windows = findBestWindows(
    participants,
    windowStart,
    windowEnd,
    trip.targetLengthNights + 1, // nights -> inclusive days
    3,
  );
  const nonResponders = participants.filter((p) => p.ranges.length === 0);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold">{trip.name}</h1>
      <p className="mb-6 text-gray-600">
        Best {trip.targetLengthNights}-night windows for {participants.length} households
      </p>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Top dates</h2>
        <BestWindows windows={windows} total={participants.length} nameById={nameById} />
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Availability heatmap</h2>
        <Heatmap counts={counts} />
      </section>

      {nonResponders.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Still to respond</h2>
          <p className="text-sm text-gray-600">
            {nonResponders.map((p) => p.name).join(', ')}
          </p>
        </section>
      )}
    </main>
  );
}
