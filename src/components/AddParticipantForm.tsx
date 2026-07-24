'use client';

import { useRef } from 'react';
import { addParticipant } from '@/actions/trip';

export function AddParticipantForm({ manageToken }: { manageToken: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <form
      action={async (fd: FormData) => {
        await addParticipant(manageToken, String(fd.get('displayName') ?? ''));
        if (ref.current) ref.current.value = '';
      }}
      className="flex gap-2"
    >
      <input
        ref={ref}
        name="displayName"
        placeholder="Household name (e.g. The Smiths)"
        className="flex-1 rounded border p-3"
      />
      <button className="rounded bg-black px-4 font-semibold text-white">Add</button>
    </form>
  );
}
