'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { newToken } from '@/lib/tokens';

export async function createTrip(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim() || 'Family Trip';

  // Blank date inputs submit '' (the key is present but empty), so the ?? fallback
  // is not enough — guard explicitly and reject invalid date strings.
  let start = String(formData.get('windowStart') ?? '').trim() || '2027-06-01';
  let end = String(formData.get('windowEnd') ?? '').trim() || '2027-08-31';
  if (Number.isNaN(new Date(start).getTime())) start = '2027-06-01';
  if (Number.isNaN(new Date(end).getTime())) end = '2027-08-31';
  // Ensure start <= end so the calendar and heatmap are never empty from reversed input.
  if (start > end) [start, end] = [end, start];

  const nightsRaw = Number(formData.get('targetLengthNights'));
  const targetLengthNights =
    Number.isFinite(nightsRaw) && nightsRaw >= 1 ? Math.floor(nightsRaw) : 7;

  const trip = await prisma.trip.create({
    data: {
      name,
      windowStart: new Date(start),
      windowEnd: new Date(end),
      targetLengthNights,
      viewToken: newToken(),
      manageToken: newToken(),
    },
  });

  redirect(`/organizer/${trip.manageToken}`);
}

export async function addParticipant(manageToken: string, displayName: string) {
  const trip = await prisma.trip.findUniqueOrThrow({ where: { manageToken } });
  await prisma.participant.create({
    data: {
      tripId: trip.id,
      displayName: displayName.trim() || 'Guest',
      editToken: newToken(),
    },
  });
  revalidatePath(`/organizer/${manageToken}`);
}
