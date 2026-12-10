# Hirely: MERN Job Portal (v3: modern frontend stack)

Job portal with a multi-stage ATS, real-time notifications, recruiter analytics and an admin panel. No AI/LLM features: plain Express logic, MongoDB queries and user-driven workflows.

## Frontend stack (v3)
React 19 · Vite 7 · Tailwind CSS v4 (CSS-first `@theme`, no config file) · React Router v7 (data router, lazy route chunks, route error boundary) · Redux Toolkit 2 + **RTK Query as the only data layer** (70 endpoints, tag invalidation, shared token refresh, Socket.io-driven cache invalidation) · Recharts 3 · Node 20.19+ required.
No axios and no redux-persist; theme, cached user and recently-viewed jobs persist through a 20-line localStorage subscriber in `src/app/store.js`.

**Windows "Application Control policy blocked ... rollup...node"**: `package.json` already overrides Rollup with its WebAssembly build. If another native binary is blocked (esbuild, Tailwind oxide), move the folder out of `Downloads` (e.g. `C:\dev`), run `Get-ChildItem -Recurse . | Unblock-File`, or use WSL2.

## Quick start

```bash
# 1. API
cd backend && cp .env.example .env     # fill MongoDB, JWT secrets, Cloudinary, SMTP
npm install
npm run seed:admin                      # creates admin + syncs indexes (text index needs this in production)
npm run dev                             # http://localhost:5000

# 2. Web
cd ../frontend && cp .env.example .env
npm install
npm run dev                             # http://localhost:5173
```

Without SMTP configured, emails (OTP, reset links, interview invites) are printed to the API console. Cloudinary is required for resume/logo/avatar uploads. MongoDB 5.0+ (Atlas) is required (`$lookup` with pipeline, `$first`).

## Typical flow
1. Recruiter signs up, verifies OTP, creates a company (drafts allowed, publishing is locked).
2. Admin logs in (seeded account), approves the company in **Admin > Company queue**.
3. Recruiter publishes a job. Job seekers search, save, apply (saved or new PDF resume).
4. Recruiter works the pipeline in **Applicants**: viewed > shortlisted > interview (email + bell + meeting link) > hired/rejected.

## Structure
```
backend/
  server.js                 http + socket.io + cron bootstrap
  src/
    app.js                  helmet, cors, sanitize, rate limit, routes
    config/                 env, db, cloudinary
    models/                 User, Company, Job, Application, Notification
    middleware/             auth (protect/optionalAuth), role (authorize), validate (zod), upload, rateLimit, error
    controllers/ routes/    auth, users, companies, jobs, applications, notifications, analytics, admin
    services/               notify (DB + socket), access helpers
    cron/scheduler.js       expire jobs 00:30, job-alert digests 08:00
    sockets/index.js        cookie-authenticated rooms: user:<id>
frontend/src/
  api/ app/ features/       axios (refresh interceptor), services, redux store (persisted auth+theme)
  components/ pages/        UI kit, layout, jobseeker / recruiter / admin workspaces
```

## API summary (`/api/v1`)
| Area | Endpoints |
|---|---|
| auth | POST signup, verify-email, resend-otp, login, refresh, logout, forgot-password, reset-password/:token, change-password; GET me |
| users | PUT profile, job-alerts; POST avatar, resume; DELETE resume |
| companies | GET /, /:id, /mine; POST /; PUT /mine; POST /mine/logo, /mine/recruiters; DELETE /mine/recruiters/:id |
| jobs | GET / (search), /:id, /:id/related, /saved/me, /mine/list, /:id/edit; POST /, /:id/save, /:id/report; PUT/DELETE /:id; PATCH /:id/status |
| applications | POST /jobs/:jobId; GET /mine, /jobs/:jobId/applicants, /:id; PATCH /:id/status, /:id/notes; DELETE /:id |
| notifications | GET /; PATCH /read-all, /:id/read; DELETE /:id |
| analytics | GET /recruiter |
| admin | GET stats, companies, users, jobs; PATCH companies/:id/verify, users/:id/block, jobs/:id/dismiss-flag; DELETE jobs/:id |

Search query params: `q, location, workMode, jobType, experienceLevel` (comma lists), `category, salaryMin, salaryMax, sort=latest|salary_high|most_viewed|relevance, page, limit`.

## v2 additions

**Frontend data layer: RTK Query** (`frontend/src/api/rtk.js`). One `createApi` with 39 endpoints, tag-based cache invalidation, a re-auth base query (refresh once, replay), and Socket.io events that invalidate tags so open screens update live. Jobs, job details, saved/following, applications, notifications, messages, interviews, companies, insights, applicants, settings and admin audit all use it. The older `useFetch` + axios pages (auth, profile, recruiter dashboard/company/job form, admin lists) still work; migrate them the same way when you touch them.

| Area | New |
|---|---|
| Settings | Account, Security (strength meter, sign out of all devices), email notification preferences per role, Appearance (light/dark/system), Privacy & data (JSON export, delete account with password + DELETE confirm) |
| Messaging | Recruiter-to-candidate chat per application, realtime via Socket.io, unread badge, email only when a thread was quiet for 30 min. Candidates can reply only after a recruiter writes first (anti-spam) |
| Interviews | Calendar list for both roles, one-click `.ics` download with a 30 min reminder |
| ATS | Kanban board with drag and drop, bulk shortlist/reject/viewed, CSV export (formula-injection safe), 1-5 star scorecard, screening questions with required answers, duplicate job as draft |
| Seekers | Rule-based recommendations (skills overlap, city, experience fit), follow companies (notified when a followed company publishes), recently viewed, share job, companies directory |
| Market | Public salary insights by category, experience and city |
| Admin | Audit log of every moderation action, targeted announcements (in-app, optional email) |

New API: `POST /auth/logout-all`, `PUT /users/preferences`, `GET /users/export`, `DELETE /users/me`, `GET /jobs/recommended`, `GET /jobs/insights/salary`, `POST /jobs/:id/duplicate`, `GET|POST /companies/:id/follow` (`GET /companies/followed/me`), `PATCH /applications/bulk-status`, `GET /applications/jobs/:jobId/export`, `GET /applications/interviews/upcoming`, `/messages/*`, `GET /admin/audit`, `POST /admin/announcements`.

## Design decisions worth knowing
- **Auth**: 15 min access + 7 day refresh JWT in HTTP-only cookies; refresh tokens are hashed, rotated on every use, and reuse revokes all sessions. For cross-site deploys set `COOKIE_SAMESITE=none` (HTTPS only).
- **Schema additions** beyond the brief (needed by listed features): `User.company`, `User.profile.totalExperienceYears` (experience filter), `Job.skills/category` (related jobs), `Job.reportsCount/isFlagged` (spam moderation), `jobAlerts.lastSentAt` (cron).
- **Privacy**: `recruiterNotes` is `select: false` and stripped from applicant responses.
- **Publishing rule**: only jobs of admin-verified companies are public; revoking verification unpublishes active jobs.
- Passwords use `bcryptjs` (pure JS bcrypt, no native build step).
