# Khandwalla Vacay 2027 — Availability Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a no-login web app where extended-family members open a private link, mark the date ranges they're available for summer 2027, and an organizer sees a live heatmap + ranked "best trip window" results.

**Architecture:** Next.js (App Router) with server actions for all reads/writes, Prisma over Supabase Postgres for storage, and a pure, unit-tested TypeScript core (`dates.ts` + `ranking.ts`) that computes the per-day availability heatmap and best-window ranking. Identity is token-based: each participant has an unguessable `editToken`; each trip has a `viewToken` for the read-only dashboard. UI is mobile-first with large touch targets so an 80-year-old can use it in under a minute.

**Tech Stack:** Next.js 14 (App Router, TypeScript), Tailwind CSS, Prisma, Supabase Postgres, Vitest (unit tests), Vercel (hosting).

---

## File Structure

```
roost/
├── prisma/
│   └── schema.prisma                      # Trip, Participant, AvailabilityRange
├── src/
│   ├── lib/
│   │   ├── dates.ts                        # date-only helpers (pure) — TDD
│   │   ├── ranking.ts                      # heatmap + best-window core (pure) — TDD
│   │   ├── tokens.ts                        # unguessable token generation
│   │   └── db.ts                            # Prisma client singleton
│   ├── actions/
│   │   ├── trip.ts                          # createTrip, addParticipant (server actions)
│   │   └── availability.ts                  # addRange, removeRange (server actions)
│   ├── app/
│   │   ├── layout.tsx                       # root layout + Tailwind
│   │   ├── page.tsx                         # create-a-trip landing
│   │   ├── organizer/[viewToken]/page.tsx   # organizer: manage participants + links
│   │   ├── p/[editToken]/page.tsx           # participant availability editor
│   │   └── trip/[viewToken]/page.tsx        # read-only results dashboard
│   └── components/
│       ├── CalendarRangePicker.tsx          # tap-start/tap-end range picker (client)
│       ├── Heatmap.tsx                       # per-day availability heatmap
│       └── BestWindows.tsx                   # ranked window list
├── tests/
│   ├── dates.test.ts
│   └── ranking.test.ts
├── .env                                     # DATABASE_URL (gitignored)
├── .env.example
├── vitest.config.ts
└── package.json
```

**Shared type contract** (defined in Task 4, `src/lib/ranking.ts`; used by later tasks):

- `ISODate` = `string` in `'YYYY-MM-DD'` form (defined in `dates.ts`, re-used everywhere).
- `DateRange` = `{ start: ISODate; end: ISODate }` (both inclusive).
- `ParticipantAvailability` = `{ id: string; name: string; ranges: DateRange[] }`.
- `DayCount` = `{ date: ISODate; count: number }`.
- `WindowResult` = `{ start: ISODate; end: ISODate; fullCount: number; partialCount: number; fullParticipantIds: string[]; missingParticipantIds: string[] }`.

**Length convention:** `targetLengthNights` (stored) → the ranking core works in **days**; callers pass `lengthDays = targetLengthNights + 1` (a 7-night stay spans 8 inclusive days, e.g. Jul 10–17). This is the ONLY place the nights→days conversion happens.

---

## Task 1: Scaffold Next.js project + tooling

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `tailwind.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`

- [ ] **Step 1: Scaffold the app in the existing repo**

The repo already exists at `c:\Users\ccie1\dev\roost` with the spec committed. Scaffold Next.js into it (accept defaults; TypeScript, Tailwind, App Router, `src/` dir, no import alias change):

```bash
cd /c/Users/ccie1/dev/roost
npx create-next-app@14 . --ts --tailwind --app --src-dir --eslint --no-import-alias --use-npm
```

If create-next-app refuses because the directory is non-empty, run it in a temp dir and copy the generated files in, preserving the existing `docs/` folder.

- [ ] **Step 2: Add Vitest**

Run:
```bash
npm install -D vitest
```

Create `vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
```

Add scripts to `package.json` (`"scripts"` block):
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Confirm the dev server and test runner boot**

Run:
```bash
npm run test
```
Expected: exits 0 with "No test files found" (no tests yet — that's fine).

Run (then Ctrl-C):
```bash
npm run dev
```
Expected: "Ready" and a local URL with no compile errors.

- [ ] **Step 4: Ensure `.env` is gitignored and add `.env.example`**

Confirm `.gitignore` contains `.env*` (create-next-app adds it). Create `.env.example`:
```
# Supabase Postgres connection string (pooled) — copy to .env and fill in
DATABASE_URL="postgresql://USER:PASSWORD@HOST:6543/postgres?pgbouncer=true"
# Direct (non-pooled) connection for prisma migrate
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/postgres"
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js + Tailwind + Vitest"
```

---

## Task 2: Prisma schema + Supabase + client

**Files:**
- Create: `prisma/schema.prisma`, `src/lib/db.ts`
- Modify: `.env` (local only, not committed)

- [ ] **Step 1: Install Prisma**

Run:
```bash
npm install prisma @prisma/client
npx prisma init --datasource-provider postgresql
```

- [ ] **Step 2: Write the schema**

Replace `prisma/schema.prisma` with:
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

model Trip {
  id                 String        @id @default(cuid())
  name               String
  windowStart        DateTime      @db.Date
  windowEnd          DateTime      @db.Date
  targetLengthNights Int           @default(7)
  viewToken          String        @unique
  createdAt          DateTime      @default(now())
  participants       Participant[]
}

model Participant {
  id          String              @id @default(cuid())
  tripId      String
  trip        Trip                @relation(fields: [tripId], references: [id], onDelete: Cascade)
  displayName String
  editToken   String              @unique
  createdAt   DateTime            @default(now())
  ranges      AvailabilityRange[]
}

model AvailabilityRange {
  id            String      @id @default(cuid())
  participantId String
  participant   Participant @relation(fields: [participantId], references: [id], onDelete: Cascade)
  startDate     DateTime    @db.Date
  endDate       DateTime    @db.Date
  createdAt     DateTime    @default(now())
}
```

- [ ] **Step 3: Point `.env` at a Supabase project**

In the Supabase dashboard create a free project. Copy the pooled connection string into `DATABASE_URL` and the direct string into `DIRECT_URL` in `.env` (do NOT commit `.env`).

- [ ] **Step 4: Run the first migration**

Run:
```bash
npx prisma migrate dev --name init
```
Expected: creates `prisma/migrations/*/migration.sql`, applies it, and generates the client. Verify tables exist:
```bash
npx prisma studio
```
Expected: `Trip`, `Participant`, `AvailabilityRange` visible (empty). Ctrl-C to close.

- [ ] **Step 5: Create the Prisma client singleton**

Create `src/lib/db.ts`:
```ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: prisma schema (Trip/Participant/AvailabilityRange) + client"
```

---

## Task 3: Date utilities (TDD)

**Files:**
- Create: `src/lib/dates.ts`
- Test: `tests/dates.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/dates.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { addDays, eachDay, daysBetween } from '../src/lib/dates';

describe('addDays', () => {
  it('adds days within a month', () => {
    expect(addDays('2027-06-01', 5)).toBe('2027-06-06');
  });
  it('rolls over month boundaries', () => {
    expect(addDays('2027-06-30', 1)).toBe('2027-07-01');
  });
  it('subtracts with negatives', () => {
    expect(addDays('2027-07-01', -1)).toBe('2027-06-30');
  });
});

describe('eachDay', () => {
  it('is inclusive of both ends', () => {
    expect(eachDay('2027-06-01', '2027-06-03')).toEqual([
      '2027-06-01', '2027-06-02', '2027-06-03',
    ]);
  });
  it('returns a single day when start === end', () => {
    expect(eachDay('2027-06-01', '2027-06-01')).toEqual(['2027-06-01']);
  });
});

describe('daysBetween', () => {
  it('counts inclusive-to-exclusive day span', () => {
    expect(daysBetween('2027-06-01', '2027-06-08')).toBe(7);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:
```bash
npx vitest run tests/dates.test.ts
```
Expected: FAIL — cannot resolve `../src/lib/dates`.

- [ ] **Step 3: Implement `dates.ts`**

Create `src/lib/dates.ts`:
```ts
export type ISODate = string; // 'YYYY-MM-DD'

function toUTC(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(date: ISODate, n: number): ISODate {
  const dt = new Date(toUTC(date));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const days: ISODate[] = [];
  let cur = start;
  while (cur <= end) {
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return days;
}

export function daysBetween(start: ISODate, end: ISODate): number {
  return Math.round((toUTC(end) - toUTC(start)) / 86_400_000);
}
```
(ISO date strings compare correctly with `<=` lexicographically, so no Date objects are needed in the loop guard.)

- [ ] **Step 4: Run tests to verify they pass**

Run:
```bash
npx vitest run tests/dates.test.ts
```
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/dates.ts tests/dates.test.ts
git commit -m "feat: date-only utilities with tests"
```

---

## Task 4: Ranking + heatmap core (TDD)

**Files:**
- Create: `src/lib/ranking.ts`
- Test: `tests/ranking.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/ranking.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import {
  participantCoversDay,
  dailyCounts,
  findBestWindows,
  type ParticipantAvailability,
} from '../src/lib/ranking';

const people: ParticipantAvailability[] = [
  { id: 'a', name: 'A', ranges: [{ start: '2027-06-01', end: '2027-06-10' }] },
  { id: 'b', name: 'B', ranges: [{ start: '2027-06-05', end: '2027-06-15' }] },
  { id: 'c', name: 'C', ranges: [] }, // non-responder
];

describe('participantCoversDay', () => {
  it('true inside an inclusive range', () => {
    expect(participantCoversDay(people[0], '2027-06-10')).toBe(true);
  });
  it('false outside', () => {
    expect(participantCoversDay(people[0], '2027-06-11')).toBe(false);
  });
});

describe('dailyCounts', () => {
  it('counts overlapping participants per day', () => {
    const counts = dailyCounts(people, '2027-06-04', '2027-06-06');
    expect(counts).toEqual([
      { date: '2027-06-04', count: 1 },
      { date: '2027-06-05', count: 2 },
      { date: '2027-06-06', count: 2 },
    ]);
  });
});

describe('findBestWindows', () => {
  it('ranks by full availability, then partial, then earliest', () => {
    // lengthDays=3, window Jun01..Jun15
    const res = findBestWindows(people, '2027-06-01', '2027-06-15', 3, 3);
    // Best 3-day window fully covered by both A and B is Jun05..Jun07 etc.
    const top = res[0];
    expect(top.fullCount).toBe(2);
    expect(top.fullParticipantIds.sort()).toEqual(['a', 'b']);
    // C never covers anything -> always missing
    expect(top.missingParticipantIds).toContain('c');
  });

  it('does not emit windows that run past windowEnd', () => {
    const res = findBestWindows(people, '2027-06-01', '2027-06-03', 3, 10);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ start: '2027-06-01', end: '2027-06-03' });
  });

  it('counts a partially-available participant in partialCount, not fullCount', () => {
    const res = findBestWindows(people, '2027-06-08', '2027-06-10', 3, 1);
    const w = res[0]; // Jun08..Jun10: A covers 08-10 fully; B covers only 08-10? B is 05-15 -> full
    // Use a window where A is partial: Jun09..Jun11 (A ends 10)
    const res2 = findBestWindows(people, '2027-06-09', '2027-06-11', 3, 1);
    const w2 = res2[0];
    expect(w2.fullParticipantIds).toContain('b'); // B 05-15 covers 09-11
    expect(w2.fullParticipantIds).not.toContain('a'); // A ends 06-10
    expect(w2.partialCount).toBeGreaterThanOrEqual(1); // A partially covers
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run:
```bash
npx vitest run tests/ranking.test.ts
```
Expected: FAIL — cannot resolve `../src/lib/ranking`.

- [ ] **Step 3: Implement `ranking.ts`**

Create `src/lib/ranking.ts`:
```ts
import { addDays, eachDay, type ISODate } from './dates';

export interface DateRange {
  start: ISODate;
  end: ISODate;
}

export interface ParticipantAvailability {
  id: string;
  name: string;
  ranges: DateRange[];
}

export interface DayCount {
  date: ISODate;
  count: number;
}

export interface WindowResult {
  start: ISODate;
  end: ISODate;
  fullCount: number;
  partialCount: number;
  fullParticipantIds: string[];
  missingParticipantIds: string[];
}

export function participantCoversDay(
  p: ParticipantAvailability,
  day: ISODate,
): boolean {
  return p.ranges.some((r) => r.start <= day && day <= r.end);
}

export function dailyCounts(
  participants: ParticipantAvailability[],
  windowStart: ISODate,
  windowEnd: ISODate,
): DayCount[] {
  return eachDay(windowStart, windowEnd).map((date) => ({
    date,
    count: participants.filter((p) => participantCoversDay(p, date)).length,
  }));
}

export function findBestWindows(
  participants: ParticipantAvailability[],
  windowStart: ISODate,
  windowEnd: ISODate,
  lengthDays: number,
  topN: number,
): WindowResult[] {
  const results: WindowResult[] = [];
  let start = windowStart;

  while (true) {
    const end = addDays(start, lengthDays - 1);
    if (end > windowEnd) break;

    const days = eachDay(start, end);
    const full: string[] = [];
    const missing: string[] = [];
    let partial = 0;

    for (const p of participants) {
      const covered = days.filter((d) => participantCoversDay(p, d)).length;
      if (covered === days.length) {
        full.push(p.id);
      } else {
        missing.push(p.id);
        if (covered > 0) partial += 1;
      }
    }

    results.push({
      start,
      end,
      fullCount: full.length,
      partialCount: partial,
      fullParticipantIds: full,
      missingParticipantIds: missing,
    });

    start = addDays(start, 1);
  }

  results.sort(
    (a, b) =>
      b.fullCount - a.fullCount ||
      b.partialCount - a.partialCount ||
      (a.start < b.start ? -1 : 1),
  );

  return results.slice(0, topN);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run:
```bash
npx vitest run tests/ranking.test.ts
```
Expected: PASS (all cases).

- [ ] **Step 5: Commit**

```bash
git add src/lib/ranking.ts tests/ranking.test.ts
git commit -m "feat: availability heatmap + best-window ranking with tests"
```

---

## Task 5: Tokens + trip/participant server actions

**Files:**
- Create: `src/lib/tokens.ts`, `src/actions/trip.ts`

- [ ] **Step 1: Write the token helper**

Create `src/lib/tokens.ts`:
```ts
import { randomBytes } from 'crypto';

// URL-safe, unguessable token (~26 chars of base32).
export function newToken(): string {
  return randomBytes(16).toString('base64url');
}
```

- [ ] **Step 2: Write the trip actions**

Create `src/actions/trip.ts`:
```ts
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
```

Note: `@/` resolves to `src/` via the default create-next-app `tsconfig` path alias. If Task 1 disabled the alias, replace `@/lib/...` with relative paths.

- [ ] **Step 3: Type-check compiles**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/tokens.ts src/actions/trip.ts
git commit -m "feat: token helper + create-trip/add-participant server actions"
```

---

## Task 6: Availability server actions

**Files:**
- Create: `src/actions/availability.ts`

- [ ] **Step 1: Write the availability actions**

Create `src/actions/availability.ts`:
```ts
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
```

- [ ] **Step 2: Type-check compiles**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/actions/availability.ts
git commit -m "feat: add/remove availability range server actions"
```

---

## Task 7: Landing + participant availability page + CalendarRangePicker

**Files:**
- Create: `src/components/CalendarRangePicker.tsx`, `src/app/p/[editToken]/page.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Build the create-trip landing page**

Replace `src/app/page.tsx`:
```tsx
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
```

- [ ] **Step 2: Build the CalendarRangePicker component**

Create `src/components/CalendarRangePicker.tsx`:
```tsx
'use client';

import { useState } from 'react';
import { eachDay, type ISODate } from '@/lib/dates';
import { addRange, removeRange } from '@/actions/availability';

interface ExistingRange {
  id: string;
  start: ISODate;
  end: ISODate;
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
          : 'Tap the first day you\u2019re available, then the last day.'}
      </p>

      {Object.entries(months).map(([month, monthDays]) => (
        <div key={month}>
          <h3 className="mb-2 font-semibold">{month}</h3>
          <div className="grid grid-cols-7 gap-1">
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
```

- [ ] **Step 3: Build the participant page**

Create `src/app/p/[editToken]/page.tsx`:
```tsx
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
```

- [ ] **Step 4: Manually verify the flow end-to-end**

Run `npm run dev`. Then:
1. Open `/`, create a trip → you land on `/organizer/<viewToken>` (page built in Task 9; for now it may 404 — that's expected until Task 9).
2. In Prisma Studio (`npx prisma studio`), copy an `editToken` from a participant you insert manually (or wait for Task 9), open `/p/<editToken>`, tap two days, confirm a green range appears and a row shows under "Your available ranges". Tap Remove; confirm it disappears.

Expected: ranges persist across refresh (stored in Postgres).

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/components/CalendarRangePicker.tsx "src/app/p/[editToken]/page.tsx"
git commit -m "feat: create-trip landing + participant availability picker"
```

---

## Task 8: Results dashboard (Heatmap + BestWindows)

**Files:**
- Create: `src/components/Heatmap.tsx`, `src/components/BestWindows.tsx`, `src/app/trip/[viewToken]/page.tsx`

- [ ] **Step 1: Build the Heatmap component**

Create `src/components/Heatmap.tsx`:
```tsx
import type { DayCount } from '@/lib/ranking';

function shade(count: number, max: number): string {
  if (count === 0 || max === 0) return 'bg-gray-100';
  const ratio = count / max;
  if (ratio > 0.8) return 'bg-green-700 text-white';
  if (ratio > 0.6) return 'bg-green-600 text-white';
  if (ratio > 0.4) return 'bg-green-400';
  if (ratio > 0.2) return 'bg-green-200';
  return 'bg-green-100';
}

export function Heatmap({ counts }: { counts: DayCount[] }) {
  const max = counts.reduce((m, c) => Math.max(m, c.count), 0);
  const months = counts.reduce<Record<string, DayCount[]>>((acc, c) => {
    const key = c.date.slice(0, 7);
    (acc[key] ??= []).push(c);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {Object.entries(months).map(([month, days]) => (
        <div key={month}>
          <h3 className="mb-2 font-semibold">{month}</h3>
          <div className="grid grid-cols-7 gap-1">
            {days.map((c) => (
              <div
                key={c.date}
                title={`${c.date}: ${c.count} available`}
                className={`flex aspect-square items-center justify-center rounded text-xs ${shade(c.count, max)}`}
              >
                {c.count}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Build the BestWindows component**

Create `src/components/BestWindows.tsx`:
```tsx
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
```

- [ ] **Step 3: Build the dashboard page**

Create `src/app/trip/[viewToken]/page.tsx`:
```tsx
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
```

- [ ] **Step 4: Manually verify the dashboard**

With at least two participants and some ranges (add via the participant page from Task 7), open `/trip/<viewToken>`. Confirm: top windows list shows medals + counts + "Missing:" names; heatmap darkens on overlapping days; non-responders listed.

- [ ] **Step 5: Commit**

```bash
git add src/components/Heatmap.tsx src/components/BestWindows.tsx "src/app/trip/[viewToken]/page.tsx"
git commit -m "feat: results dashboard with heatmap + ranked best windows"
```

---

## Task 9: Organizer page (manage participants + copy links)

**Files:**
- Create: `src/app/organizer/[viewToken]/page.tsx`, `src/components/AddParticipantForm.tsx`, `src/components/CopyLink.tsx`

- [ ] **Step 1: Build the add-participant form (client, calls the action)**

Create `src/components/AddParticipantForm.tsx`:
```tsx
'use client';

import { useRef } from 'react';
import { addParticipant } from '@/actions/trip';

export function AddParticipantForm({ viewToken }: { viewToken: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <form
      action={async (fd: FormData) => {
        await addParticipant(viewToken, String(fd.get('displayName') ?? ''));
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
```

- [ ] **Step 2: Build a copy-link button**

Create `src/components/CopyLink.tsx`:
```tsx
'use client';

export function CopyLink({ url, label }: { url: string; label: string }) {
  return (
    <button
      onClick={() => navigator.clipboard.writeText(url)}
      className="rounded border px-3 py-1 text-sm"
    >
      Copy {label}
    </button>
  );
}
```

- [ ] **Step 3: Build the organizer page**

Create `src/app/organizer/[viewToken]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '@/lib/db';
import { AddParticipantForm } from '@/components/AddParticipantForm';
import { CopyLink } from '@/components/CopyLink';

export default async function OrganizerPage({
  params,
}: {
  params: { viewToken: string };
}) {
  const trip = await prisma.trip.findUnique({
    where: { viewToken: params.viewToken },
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

      <AddParticipantForm viewToken={trip.viewToken} />
      <p className="mt-2 text-sm text-gray-500">
        Add each household, copy their private link, and text it to them.
      </p>
    </main>
  );
}
```

- [ ] **Step 4: Manually verify the full loop**

Run `npm run dev`. Create a trip on `/`, land on the organizer page, add two households, copy each link, open each `/p/<editToken>` and mark ranges, then open the dashboard link and confirm results reflect the inputs.

- [ ] **Step 5: Commit**

```bash
git add "src/app/organizer/[viewToken]/page.tsx" src/components/AddParticipantForm.tsx src/components/CopyLink.tsx
git commit -m "feat: organizer page — manage households + copy private links"
```

---

## Task 10: Deploy to Vercel + verification

**Files:**
- Modify: `.env.example` (already present); no code changes expected

- [ ] **Step 1: Push to a Git remote**

Create a private GitHub repo and push:
```bash
git remote add origin <your-repo-url>
git push -u origin main
```

- [ ] **Step 2: Import to Vercel and set env vars**

In Vercel: New Project → import the repo. Set `DATABASE_URL` and `DIRECT_URL` (same Supabase values as local) in Project → Settings → Environment Variables.

- [ ] **Step 3: Ensure Prisma generates on build**

Add a `postinstall` script to `package.json` so the client is generated on Vercel:
```json
"postinstall": "prisma generate"
```
Commit:
```bash
git add package.json
git commit -m "chore: prisma generate on install for Vercel builds"
git push
```

- [ ] **Step 4: Verify the production deployment**

On the deployed URL: create a trip, add a household, open its link on a phone, mark availability, open the dashboard. Confirm the private link and dashboard link (from Copy buttons) use the production host, not localhost.

- [ ] **Step 5: Tag the release**

```bash
git tag v1-availability-core
git push --tags
```

---

## Self-Review Notes

- **Spec coverage:** organizer/participant/viewer roles (Tasks 5,7,9), token identity (Task 5), household-granularity participants (Task 9 copy), single-tier ranges (Task 4/6), calendar tap-start/tap-end picker (Task 7), heatmap + best-window finder with missing/non-responder lists (Tasks 4,8), Next.js+Prisma+Supabase+Vercel (Tasks 1,2,10). All spec sections mapped.
- **Length convention** (nights→days) is applied in exactly one place: `trip/[viewToken]/page.tsx` passes `targetLengthNights + 1`.
- **Type consistency:** `ISODate`, `DateRange`, `ParticipantAvailability`, `DayCount`, `WindowResult` defined in Tasks 3–4 and consumed unchanged in Tasks 7–9.
- **Deferred (not in this plan):** destination voting, budget, headcount/rooms, discussion, preferred-tier ranges, timezone edge handling, organizer-edits-participant.
