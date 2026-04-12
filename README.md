# SkillPilot AI Monorepo MVP

Production-ready MVP monorepo for **SkillPilot AI** (AI Learning Path Optimizer):
- CV upload from frontend directly to S3 via presigned URL
- Postgres metadata persistence
- n8n trigger after upload finalize
- secure n8n webhook ingestion with HMAC verification
- normalized analysis/roadmap/recommendation persistence and dashboard display

## Stack
- Frontend: Next.js 14, TypeScript, Tailwind CSS, shadcn-style UI, TanStack Query
- Backend: NestJS, TypeScript, JWT auth, Zod validation
- Database: PostgreSQL + Prisma
- Storage: AWS S3 (AWS SDK v3)
- Monorepo: npm workspaces

## Monorepo Structure

```txt
.
├── apps
│   ├── api
│   │   ├── mocks
│   │   │   ├── n8n-callback-failure.json
│   │   │   └── n8n-callback-success.json
│   │   ├── prisma
│   │   │   ├── migrations
│   │   │   │   ├── 20260410000100_init
│   │   │   │   │   └── migration.sql
│   │   │   │   └── migration_lock.toml
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   └── src
│   │       ├── analysis
│   │       ├── applications
│   │       ├── auth
│   │       ├── common
│   │       ├── database
│   │       ├── integrations
│   │       ├── recommendations
│   │       ├── roadmap
│   │       ├── uploads
│   │       ├── users
│   │       ├── webhooks
│   │       ├── app.module.ts
│   │       └── main.ts
│   └── web
│       └── src
│           ├── app
│           │   ├── login
│           │   ├── register
│           │   └── dashboard
│           │       ├── upload
│           │       └── applications
│           │           └── [id]
│           │               ├── analysis
│           │               ├── roadmap
│           │               └── recommendations
│           ├── components
│           ├── hooks
│           ├── lib
│           └── types
├── packages
│   └── shared-types
│       └── src
├── postman
│   └── SkillPilot-AI.postman_collection.json
├── docker-compose.yml
└── .env.example
```

## Architecture Flow
1. Frontend creates application (`POST /api/applications`)
2. Frontend requests presigned URL (`POST /api/uploads/presign`)
3. Frontend uploads PDF directly to S3 via `PUT uploadUrl`
4. Frontend finalizes upload (`POST /api/uploads/finalize`)
5. Backend marks `UPLOADED`, triggers n8n, then marks `PROCESSING`
6. n8n calls webhook (`POST /api/webhooks/n8n/cv-analysis-completed`)
7. Backend verifies HMAC (`x-n8n-signature`), stores `WebhookEvent`, persists normalized analysis and marks status `ANALYZED`/`FAILED`
8. Frontend dashboard polls status and renders analysis/roadmap/recommendations

## Environment
Copy `.env.example` values to your local `.env` (root and app-level as needed).

Required variables:

```env
DATABASE_URL=
JWT_SECRET=
APP_BASE_URL=
API_BASE_URL=
N8N_CALLBACK_BASE_URL=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=ap-south-1
S3_BUCKET=skillpilot-s3-kunal-test
N8N_TRIGGER_URL=
N8N_SHARED_SECRET=
MOCK_N8N=false
```

For frontend:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001/api
```

## Local Setup
1. Start Postgres:
   ```bash
   docker compose up -d postgres
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client and run migration:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```
4. Seed demo user:
   ```bash
   npm run prisma:seed
   ```
5. Run apps:
   ```bash
   npm run dev
   ```

Frontend: [http://localhost:3000](http://localhost:3000)
Backend: [http://localhost:3001/api](http://localhost:3001/api)

## Demo Credentials (Seed)
- Email: `demo@skillpilot.ai`
- Password: `Password123!`

## Key Backend Endpoints
### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Applications
- `POST /api/applications`
- `GET /api/applications`
- `GET /api/applications/:id`
- `GET /api/applications/:id/analysis`
- `GET /api/applications/:id/roadmap`
- `GET /api/applications/:id/recommendations`
- `GET /api/applications/:id/progress`

### Uploads
- `POST /api/uploads/presign`
- `POST /api/uploads/finalize`

### Integrations
- `POST /api/integrations/n8n/trigger-analysis`

### Webhook
- `POST /api/webhooks/n8n/cv-analysis-completed`
- `POST /api/webhooks/n8n/cv-analysis-progress`

## S3 Key Conventions
- Resumes: `resumes/{userId}/{applicationId}/{timestamp}-{originalFileName}`
- Analysis JSON: `analysis/{userId}/{applicationId}/cv-analysis.json`

## Signature Verification
- Outbound trigger signature: HMAC SHA256 over raw JSON body using `N8N_SHARED_SECRET`
- Included in header: `x-n8n-signature`
- Also included in outbound payload as `signature`
- Inbound webhook signature: `x-n8n-signature` verified against raw request body
- Invalid signature => `401 Unauthorized`

## Mock Mode
Set:
```env
MOCK_N8N=true
```
In mock mode, finalize triggers a delayed local callback that simulates successful analysis ingestion.

## Curl Examples
### Register
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{
    "name":"Demo User",
    "email":"demo+1@skillpilot.ai",
    "password":"Password123!",
    "targetRole":"Full-Stack Developer",
    "experienceLevel":"Intermediate"
  }'
```

### Login
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@skillpilot.ai","password":"Password123!"}'
```

### Create Application
```bash
curl -X POST http://localhost:3001/api/applications \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "originalFileName":"resume.pdf",
    "mimeType":"application/pdf",
    "fileSize":123456
  }'
```

### Presign Upload
```bash
curl -X POST http://localhost:3001/api/uploads/presign \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "applicationId":"APP_ID",
    "fileName":"resume.pdf",
    "mimeType":"application/pdf"
  }'
```

### Finalize Upload
```bash
curl -X POST http://localhost:3001/api/uploads/finalize \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "applicationId":"APP_ID",
    "s3Key":"resumes/userId/APP_ID/1710000000000-resume.pdf",
    "s3Url":"https://skillpilot-s3-kunal-test.s3.ap-south-1.amazonaws.com/resumes/userId/APP_ID/1710000000000-resume.pdf",
    "originalFileName":"resume.pdf",
    "mimeType":"application/pdf",
    "fileSize":123456
  }'
```

### Test n8n Webhook (HMAC signed)
```bash
BODY_FILE=apps/api/mocks/n8n-callback-success.json
SIG=$(openssl dgst -sha256 -hmac "$N8N_SHARED_SECRET" "$BODY_FILE" | awk '{print $2}')

curl -X POST http://localhost:3001/api/webhooks/n8n/cv-analysis-completed \
  -H 'Content-Type: application/json' \
  -H "x-n8n-signature: $SIG" \
  --data-binary @${BODY_FILE}
```

## Notes
- Frontend never uploads CV directly to n8n.
- Upload is direct-to-S3 via presigned URL.
- Results are ingested only through signed webhook callback.
- If n8n is hosted remotely, `API_BASE_URL=http://localhost:3001` is not reachable from n8n. Set `N8N_CALLBACK_BASE_URL` to a public URL (for example via ngrok/cloudflared) so callback and progress webhooks can reach your API.

Example with ngrok:
```bash
ngrok http 3001
# then set:
# N8N_CALLBACK_BASE_URL=https://<your-ngrok-domain>
```
