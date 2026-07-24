'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';

export async function addRange(
  editToken: string,
  startDate: string,
  endDate: string,
) {
  const participant = await prisma.participant.findUniqueOrThrow({
    where: { editToken },
  });

  // Normalize so start <= end.
  const [s, e] = startDate <= endDate ? [startDate, endDate] : [endDate, startDate];

  await prisma.availabilityRange.create({
    data: {
      participantId: participant.id,
      startDate: new Date(s),
      endDate: new Date(e),
    },
  });

  revalidatePath(`/p/${editToken}`);
}

export async function removeRange(editToken: string, rangeId: string) {
  const participant = await prisma.participant.findUniqueOrThrow({
    where: { editToken },
  });

  // Only allow deleting ranges owned by this participant.
  await prisma.availabilityRange.deleteMany({
    where: { id: rangeId, participantId: participant.id },
  });

  revalidatePath(`/p/${editToken}`);
}
