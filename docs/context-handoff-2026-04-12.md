# SkillPilot AI Context Handoff

Generated on 2026-04-12

## Repo and Environment

- Workspace path: `/Users/kunalrohilla/Downloads/Roadmap`
- Git remote: `git@github.com:Kunal061/Skill-Pilot.git`
- Latest pushed commit on main: `a9bdb30 v-1`
- Stack:
  - Frontend: Next.js 14 app in `apps/web`
  - Backend: NestJS + Prisma in `apps/api`
  - Database: Postgres 16 via Docker Compose
  - File storage: S3 for uploaded CV PDFs

## What Was Implemented Before This Handoff

### 1. Full-stack performance and pagination work

The requested performance plan was implemented across frontend and backend.

- `GET /applications` now supports paginated responses with `page`, `pageSize`, and optional `status`, while preserving legacy array behavior when pagination params are omitted.
- Dashboard now uses server-side pagination and URL-driven filter state instead of client-side full-list sorting/filtering.
- Application detail endpoints were split into more targeted backend fetch paths instead of one broad include tree.
- Progress polling was optimized with `includeEvents=false` for lightweight frontend polling.
- Database indexes were added for common read-heavy paths:
  - `Application(userId, createdAt desc)`
  - `WebhookEvent(applicationId, source, eventType, createdAt desc)`
- API response compression was added.
- Frontend polling was consolidated and reduced.
- Expensive dashboard visual effects were stripped down for better responsiveness.

### 2. Upload flow improvement

After CV upload, users are now redirected directly to the analysis/score page instead of manually switching tabs.

- File changed earlier: `apps/web/src/components/upload/cv-upload-form.tsx`
- Current redirect target: `/dashboard/applications/<id>/analysis`

### 3. Frontend bug hunt and fixes

The following frontend issues were identified and fixed:

- Result pages claimed they would auto-refresh, but analysis/roadmap/recommendations only fetched once. This is now fixed with controlled polling while results are still missing.
- Roadmap topic sorting mutated cached React Query data in place. This now uses a copied array before sorting.
- The compact progress endpoint was queried unnecessarily on first mount before application status was known. Polling is now gated more tightly.
- ESLint was not configured properly and `next lint` was interactive/broken. ESLint config and compatible dependency versions were added, and lint/build now pass.

Files touched for these fixes:

- `apps/web/src/app/dashboard/applications/[id]/analysis/page.tsx`
- `apps/web/src/app/dashboard/applications/[id]/roadmap/page.tsx`
- `apps/web/src/app/dashboard/applications/[id]/recommendations/page.tsx`
- `apps/web/src/hooks/use-application-realtime.ts`
- `apps/web/src/lib/application-status.ts`
- `apps/web/src/app/dashboard/page.tsx`
- `apps/web/src/components/effects/splash-cursor.jsx`
- `apps/web/.eslintrc.json`
- `apps/web/package.json`
- `package-lock.json`

Validation completed successfully:

- `npm run lint -w apps/web`
- `npm run build -w apps/web`

## Runtime Status At Time Of Handoff

Services were restarted and confirmed working.

- Frontend is running on `http://localhost:3000`
- Backend is running on `http://localhost:3001`
- Postgres is running via Docker Compose on `localhost:5432`

Sanity checks that passed:

- Frontend `GET /login` returned `200`
- Backend `GET /api/auth/me` returned `401` without token, which confirms the API is running

## Important Operational Note

At one point, the Next.js dev server showed a stale/corrupted `.next` state where routes existed in source but returned `404`. This was resolved operationally by:

- killing the frontend dev server
- deleting `apps/web/.next`
- restarting `next dev`

This looked like a dev-cache issue rather than a source-code routing bug.

## Where Data Is Stored

### Database

All generated results are stored in Postgres database `skillpilot` inside Docker container `skillpilot-postgres`.

Connection pattern from env example:

`postgresql://skillpilot:skillpilot@localhost:5432/skillpilot?schema=public`

### Tables / Prisma models

- `Application`
  - upload metadata and lifecycle state
  - stores `originalFileName`, `s3Key`, `s3Url`, `uploadedAt`, `status`
- `CvAnalysis`
  - summary and scores
  - stores `cvScore`, `atsScore`, `roleMatchScore`, `summary`
- `ExtractedSkill`
  - extracted skills linked to `CvAnalysis`
- `SkillGap`
  - skill gaps linked to `CvAnalysis`
- `Roadmap`
  - roadmap header linked to `Application`
- `RoadmapTopic`
  - roadmap items linked to `Roadmap`
- `Recommendation`
  - recommendations linked to `Application`
- `WebhookEvent`
  - webhook payloads / progress / callback records

### File storage

Uploaded CV PDFs are not stored in Postgres. They are stored in S3, and the DB keeps references via:

- `Application.s3Key`
- `Application.s3Url`

## Example Known Record

One previously inspected analyzed application:

- `applicationId`: `cmnt6r3qd00418d2c6ee9t5hc`
- status: `ANALYZED`
- file: `kartik_resume.pdf`

## Helpful Inspection Commands

Start Postgres shell:

```bash
docker exec -it skillpilot-postgres psql -U skillpilot -d skillpilot
```

List latest applications:

```sql
SELECT id, status, "originalFileName", "createdAt", "updatedAt"
FROM "Application"
ORDER BY "createdAt" DESC
LIMIT 20;
```

Fetch analysis for one application:

```sql
SELECT id AS "analysisId", "applicationId", summary, "cvScore", "atsScore", "roleMatchScore", "createdAt"
FROM "CvAnalysis"
WHERE "applicationId" = '<APP_ID>';
```

Fetch roadmap:

```sql
SELECT id AS "roadmapId", "applicationId", title, summary, "readinessScore", "estimatedWeeks", "createdAt"
FROM "Roadmap"
WHERE "applicationId" = '<APP_ID>';
```

Fetch recommendations:

```sql
SELECT "topicTitle", score, type, reason, "createdAt"
FROM "Recommendation"
WHERE "applicationId" = '<APP_ID>'
ORDER BY score DESC NULLS LAST, "createdAt" DESC;
```

Fetch webhook/progress history:

```sql
SELECT "eventType", source, processed, "createdAt"
FROM "WebhookEvent"
WHERE "applicationId" = '<APP_ID>'
ORDER BY "createdAt" DESC;
```

## Current Working Tree Status

The repo is not clean right now. These frontend fixes are implemented locally but not committed yet:

- `apps/web/package.json`
- `apps/web/src/app/dashboard/applications/[id]/analysis/page.tsx`
- `apps/web/src/app/dashboard/applications/[id]/recommendations/page.tsx`
- `apps/web/src/app/dashboard/applications/[id]/roadmap/page.tsx`
- `apps/web/src/app/dashboard/page.tsx`
- `apps/web/src/components/effects/splash-cursor.jsx`
- `apps/web/src/hooks/use-application-realtime.ts`
- `apps/web/src/lib/application-status.ts`
- `package-lock.json`
- untracked: `apps/web/.eslintrc.json`

These local changes include the frontend bug fixes and lint stabilization described above.

## Useful Restart Commands

Restart Postgres:

```bash
docker compose down
docker compose up -d
```

Run backend:

```bash
npm run dev:api
```

Run frontend:

```bash
npm run dev:web
```

## Recommended Next Step In A New Chat

If continuing from this state in another chat, a good starting instruction would be:

> Read `docs/context-handoff-2026-04-12.md`, inspect the current uncommitted frontend fixes, and help me either verify the full upload-to-analysis flow end-to-end or commit and push the pending changes.
