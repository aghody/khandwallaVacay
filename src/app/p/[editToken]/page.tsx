import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { CalendarRangePicker } from '@/components/CalendarRangePicker';

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default async function ParticipantPage({
  params,
}: {
  params: { editToken: string };
}) {
  const participant = await prisma.participant.findUnique({
    where: { editToken: params.editToken },
    include: { trip: true, ranges: { orderBy: { startDate: 'asc' } } },
  });

  if (!participant) notFound();

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-xl font-bold">{participant.trip.name}</h1>
      <p className="mb-4 text-gray-600">
        Hi {participant.displayName} — mark the dates you can go.
      </p>
      <CalendarRangePicker
        editToken={participant.editToken}
        windowStart={iso(participant.trip.windowStart)}
        windowEnd={iso(participant.trip.windowEnd)}
        existing={participant.ranges.map((r) => ({
          id: r.id,
          start: iso(r.startDate),
          end: iso(r.endDate),
        }))}
      />
    </main>
  );
}
