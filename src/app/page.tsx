import { createTrip } from '@/actions/trip';

export default function Home() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="mb-4 text-2xl font-bold">Plan a family trip</h1>
      <form action={createTrip} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Trip name</span>
          <input name="name" defaultValue="Khandwalla Vacay 2027"
            className="mt-1 w-full rounded border p-3" />
        </label>
        <div className="flex gap-3">
          <label className="block flex-1">
            <span className="text-sm font-medium">From</span>
            <input type="date" name="windowStart" defaultValue="2027-06-01"
              className="mt-1 w-full rounded border p-3" />
          </label>
          <label className="block flex-1">
            <span className="text-sm font-medium">To</span>
            <input type="date" name="windowEnd" defaultValue="2027-08-31"
              className="mt-1 w-full rounded border p-3" />
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-medium">Trip length (nights)</span>
          <input type="number" name="targetLengthNights" defaultValue={7} min={1}
            className="mt-1 w-full rounded border p-3" />
        </label>
        <button className="w-full rounded bg-black p-3 font-semibold text-white">
          Create trip
        </button>
      </form>
    </main>
  );
}
