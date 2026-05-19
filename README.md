# Learn Plan Dashboard

A React + Node dashboard for importing Microsoft Learn courses, planning modules onto a calendar, tracking status, and reviewing planned vs actual progress.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## What Is Included

- Microsoft Learn import endpoint: `POST /api/scrape`
- Planner endpoint: `POST /api/plan`
- Multiple courses in one plan
- Course, learning path, task resources as notes or links
- Day, week, month, and year calendar controls
- Drag-and-drop task rescheduling
- Status tracking: yet to start, in progress, complete
- Overload coloring for days beyond planned effort
- Risk coloring for tasks pushed into the future or moved more than once
- Progress, planned vs actual, velocity, and performance metrics

## Supabase

Run `supabase/schema.sql` in your Supabase SQL editor. The UI saves to `app_state` when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, and falls back to local storage when they are not.

## Vercel

Set these environment variables in Vercel:

```bash
VITE_API_URL=/api
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

`vercel.json` routes `/api/*` to the Express app and everything else to the Vite build.
