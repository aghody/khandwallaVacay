'use server';

import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { newToken } from '@/lib/tokens';

export async function createTrip(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim() || 'Family Trip';
  const windowStart = String(formData.get('windowStart') ?? '2027-06-01');
  const windowEnd = String(formData.get('windowEnd') ?? '2027-08-31');
  const targetLengthNights = Number(formData.get('targetLengthNights') ?? 7);

  const trip = await prisma.trip.create({
    data: {
      name,
      windowStart: new Date(windowStart),
      windowEnd: new Date(windowEnd),
      targetLengthNights,
      viewToken: newToken(),
    },
  });

  redirect(`/organizer/${trip.viewToken}`);
}

export async function addParticipant(viewToken: string, displayName: string) {
  const trip = await prisma.trip.findUniqueOrThrow({ where: { viewToken } });
  await prisma.participant.create({
    data: {
      tripId: trip.id,
      displayName: displayName.trim() || 'Guest',
      editToken: newToken(),
    },
  });
}
