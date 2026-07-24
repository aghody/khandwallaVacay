import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '@/lib/db';
import { AddParticipantForm } from '@/components/AddParticipantForm';
import { CopyLink } from '@/components/CopyLink';

export default async function OrganizerPage({
  params,
}: {
  params: { manageToken: string };
}) {
  const trip = await prisma.trip.findUnique({
    where: { manageToken: params.manageToken },
    include: { participants: { orderBy: { createdAt: 'asc' } } },
  });

  if (!trip) notFound();

  const host = headers().get('host') ?? 'localhost:3000';
  const proto = host.startsWith('localhost') ? 'http' : 'https';
  const base = `${proto}://${host}`;

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold">{trip.name}</h1>
      <div className="my-4 flex items-center gap-2">
        <a className="text-blue-600 underline" href={`/trip/${trip.viewToken}`}>
          View results dashboard
        </a>
        <CopyLink url={`${base}/trip/${trip.viewToken}`} label="dashboard link" />
      </div>

      <h2 className="mb-2 text-lg font-semibold">Households</h2>
      <ul className="mb-4 space-y-2">
        {trip.participants.map((p) => (
          <li key={p.id} className="flex items-center justify-between rounded border p-3">
            <span>{p.displayName}</span>
            <CopyLink url={`${base}/p/${p.editToken}`} label="their link" />
          </li>
        ))}
      </ul>

      <AddParticipantForm manageToken={trip.manageToken} />
      <p className="mt-2 text-sm text-gray-500">
        Add each household, copy their private link, and text it to them.
      </p>
    </main>
  );
}
