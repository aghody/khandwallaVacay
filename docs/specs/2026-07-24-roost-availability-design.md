# Roost — Availability Core (v1) Design

- **Date:** 2026-07-24
- **Status:** Approved (design), pending implementation plan
- **Working title:** Khandwalla Vacay 2027 (rename freely)

## Purpose

Plan a large extended-family vacation for **summer 2027** by finding the dates
that work for the most people. The group ranges from ~8 to 80+ years old with
wide variation in tech comfort, so **low friction is the primary design
constraint** — if the least tech-savvy relative can't participate in under a
minute with no account, the tool has failed.

v1 does exactly one job: **land on the best trip dates.** Once dates are chosen,
reservations happen outside the app.

This is the first phase of a longer-term family-trip planning **hub**. Later
phases (explicitly deferred, see below) add destination voting, budget/cost,
headcount & rooms, and discussion. The v1 data model is additive so those bolt
on without rework.

## Non-Goals (deferred to later phases)

- Destination voting
- Budget / cost tracking
- Headcount & room/lodging assignments
- Discussion threads / shared notes
- Actual reservations or payments
- Real user accounts / passwords

These are wanted eventually but are **not** built in v1.

## Users & Roles

- **Organizer** (the user): creates the trip, sets the window and target trip
  length, adds participants, distributes each participant's private link, and
  watches the results dashboard.
- **Participant**: opens their private link (no login), adds one or more date
  ranges they are available, can return and edit anytime.
- **Viewer**: anyone with the read-only dashboard link can see live results.

### Identity model

- **No passwords.** Each participant has a unique, unguessable **edit token**
  embedded in their link. Opening the link authenticates them as themselves;
  they can edit only their own ranges.
- The trip has a separate **view token** for a read-only results dashboard that
  can be shared with everyone.
- Distribution of the N per-person links is the organizer's job (text/WhatsApp/
  email — outside the app).

### Participant granularity

A "participant" is simply a named entry. Granularity is the organizer's choice;
for a family trip this is typically **one entry per household** ("The Smiths",
"Grandma & Grandpa", "Aunt Jo") because a household is free/not-free together.
This keeps the list short and means children don't need their own links.
_(Confirmed judgment call.)_

## Data Model (Prisma / Postgres)

```
Trip
  id                 String   @id
  name               String
  windowStart        DateTime // e.g. 2027-06-01
  windowEnd          DateTime // e.g. 2027-08-31
  targetLengthNights Int      // default 7, adjustable
  viewToken          String   @unique
  createdAt          DateTime @default(now())
  participants       Participant[]

Participant
  id          String   @id
  tripId      String
  trip        Trip     @relation(...)
  displayName String
  editToken   String   @unique
  createdAt   DateTime @default(now())
  ranges      AvailabilityRange[]

AvailabilityRange
  id            String   @id
  participantId String
  participant   Participant @relation(...)
  startDate     DateTime // inclusive, date-only
  endDate       DateTime // inclusive, date-only
```

That is the complete v1 schema. Later-phase tables (votes, expenses, rooms,
comments) are added alongside without modifying these.

## Availability Input Screen (friendliness-critical)

- A month-by-month calendar covering the trip window (default summer 2027).
- Interaction: **tap a start date, tap an end date** → adds a highlighted
  "I'm available" block. Add as many blocks as desired. Tap a block to remove it.
- Large touch targets; works on any phone or computer; no horizontal scrolling.
- **Single tier only** in v1: ranges mean simply "available." No Yes/Maybe/No or
  preferred/possible distinction (deferred). _(Confirmed judgment call.)_

## Results Dashboard (the payoff)

- **Heatmap:** every day in the window is colored by how many participants' ranges
  cover it (light → dark = more people free). Surfaces the good stretches at a
  glance.
- **Best-window finder:** slide a window of the target length across every start
  day in the window. Rank candidate windows by the number of participants
  **fully available for the entire window**, with a tiebreaker on partial
  coverage (participant available for part of the window). Default length **7
  nights**, adjustable via a slider on the dashboard. _(Confirmed judgment call.)_
  - Example output: "🥇 Jul 10–17 — 9 of 11 available (missing: The Smiths,
    Aunt Jo)."
- **Response tracking:** show who is still missing from each top window and who
  has not responded at all, so the organizer knows whom to nudge.

### Ranking algorithm (sketch)

1. Build a per-day count: for each day D in `[windowStart, windowEnd]`, count
   participants with a range covering D.
2. For each possible window start S in `[windowStart, windowEnd - targetLength]`,
   compute:
   - `fullCount` = participants whose ranges cover **every** day of the window.
   - `partialCount` = participants covering at least one but not all days.
3. Sort windows by `fullCount` desc, then `partialCount` desc.
4. Return top N windows plus, for each, the list of participants not fully
   available (the "missing" list) and the list of non-responders.

Computed server-side from the stored ranges.

## Architecture & Deployment

- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS.
- **Data:** Prisma → Postgres (Neon or Supabase free tier).
- **Hosting:** Vercel (free tier). Real shareable URL.
- **Repo:** new standalone git repository at `c:\Users\ccie1\dev\roost`
  (separate from Resonance).
- Reads/writes via Next.js server actions. Heatmap and window ranking computed
  server-side.

## Success Criteria

- An 80-year-old relative can open their link and mark availability in under a
  minute on a phone, with no account.
- The organizer can see, at any time, the ranked best 7-night windows and who is
  missing/unresponsive for each.
- Deployed to a public Vercel URL that can be texted to the family.

## Open Questions / Future

- Later phases: destination voting, budget, headcount & rooms, discussion.
- Possible v1.1 additions: a "preferred" second tier for ranges; timezone/date
  boundary handling; organizer editing of participant entries.

```

```
