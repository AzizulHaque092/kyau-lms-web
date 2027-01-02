# KYAU LMS — Web

Next.js 16 (App Router), TypeScript, Tailwind CSS 4. Talks to the API in `../backend`.

## Run

    cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000
    npm install
    npm run dev                  # http://localhost:3000

The backend's `APP_URL` must be this app's address (CORS and the links in emails).

## Pages

| Path | Who | What |
| --- | --- | --- |
| `/login` | everyone | Email or university ID + password |
| `/forgot-password` | everyone | Emails a reset link |
| `/change-password` | temporary password | First sign-in: replace the admin-issued temporary password |
| `/reset-password?token=…` | everyone | Target of the emailed link |
| `/dashboard` | signed in | Role-aware home; teachers and students see today's classes and how many are tomorrow |
| `/sections` | signed in | Sections the user may see (admins: department; teacher: taught; student: enrolled, join by code) |
| `/sections/[id]` | signed in | Teachers, enrollment code, **Weekly routine** (the department or its teachers set it; each slot becomes a class every week), **Classes** (teachers set topics, postpone, switch online/in person, attach notes, cancel, add extra classes; Join opens 10 min before), **Materials**, students |
| `/schedule` | teacher, student | Today, Tomorrow, week by week, and the weekly routine |
| `/profile` | signed in | Photo, phone, change password |
| `/admin/users` | admin | Search/filter, add, edit, deactivate, issue a new temporary password, CSV/Excel import |

## How auth works

- Tokens live in httpOnly cookies set by the API; JavaScript never sees them.
  Every request uses `credentials: "include"` (`src/lib/api.ts`).
- Non-GET requests send `x-csrf-token`, fetched once from `/auth/csrf-token`
  and fetched again if the server rejects it.
- On a 401 the client calls `/auth/refresh` once and retries. Only one refresh runs at a
  time, across all tabs (Web Locks API): sending a used refresh token ends the session.
- `src/app/(app)/layout.tsx` sends signed-out visitors to `/login`. That only hides pages;
  the API checks the session and role on every request.

## Temporary passwords

Adding or importing users shows each one a temporary password once (import: download as CSV).
A user signed in with one (`mustChangePassword: true`) is sent to `/change-password`
and the API refuses everything else until they set their own.

## Deployment note

The API's cookies are `SameSite=Strict`, so the app and the API must be on the same
site, e.g. `lms.kyau.edu.bd` and `api.lms.kyau.edu.bd`, or one domain with Nginx sending
`/api` to the backend. Use HTTPS so `navigator.locks` is available.
