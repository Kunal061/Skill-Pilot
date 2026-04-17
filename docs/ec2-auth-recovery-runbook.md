# EC2 Auth 500 Recovery Runbook

This runbook is for fixing `500` responses on:

- `POST /api/auth/login`
- `POST /api/auth/register`

Target endpoint:

- `http://13.233.119.169:3001/api`

## 1. Capture failing response and backend logs

Run from local machine:

```bash
curl -i -X POST http://13.233.119.169:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@skillpilot.ai","password":"Password123!"}'
```

SSH into EC2 and detect process manager:

```bash
ps aux | grep -E 'node|pm2|nestjs|dist/main.js' | grep -v grep
systemctl list-units --type=service | grep -Ei 'skillpilot|node|api'
docker ps
```

Check logs while replaying one failing request:

```bash
pm2 logs --lines 200
journalctl -u <service-name> -n 200 --no-pager
# or
docker logs <container-name> --tail 200
```

## 2. Verify runtime env and database reachability

From the deployed backend directory:

```bash
printenv | grep -E 'DATABASE_URL|JWT_SECRET|API_BASE_URL|N8N_SHARED_SECRET'
```

Quick DB check:

```bash
node -e "const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.$queryRaw\`SELECT 1\`.then(r=>{console.log('db ok',r);}).catch(e=>{console.error(e);process.exit(1)}).finally(()=>p.$disconnect())"
```

## 3. Apply Prisma migrations and seed

From repo root on EC2:

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

If you run only API workspace scripts:

```bash
npm run prisma:generate -w apps/api
npm run prisma:migrate -w apps/api
npm run prisma:seed -w apps/api
```

## 4. Build and restart API

```bash
npm run build -w apps/api
```

Restart using your manager:

```bash
pm2 restart <api-process-name>
systemctl restart <service-name>
docker compose up -d --build
```

## 5. Post-fix smoke tests

Successful login:

```bash
curl -i -X POST http://13.233.119.169:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@skillpilot.ai","password":"Password123!"}'
```

Wrong password should return 401:

```bash
curl -i -X POST http://13.233.119.169:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@skillpilot.ai","password":"WrongPassword123"}'
```

Register and login new user:

```bash
EMAIL="ec2test+$(date +%s)@skillpilot.ai"

curl -i -X POST http://13.233.119.169:3001/api/auth/register \
  -H 'Content-Type: application/json' \
  -d "{\"name\":\"EC2 Test\",\"email\":\"${EMAIL}\",\"password\":\"Password123!\",\"targetRole\":\"Full-Stack Developer\",\"experienceLevel\":\"Intermediate\"}"

curl -i -X POST http://13.233.119.169:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"${EMAIL}\",\"password\":\"Password123!\"}"
```

Health endpoints:

```bash
curl -i http://13.233.119.169:3001/api/health
curl -i http://13.233.119.169:3001/api/health/readiness
```

Expected:

- `GET /api/health` -> `200`
- `GET /api/health/readiness` -> `200` when DB is up, `503` when DB is down

## 6. iOS validation

In app hidden API settings (Account tab, tap version 7 times), confirm base URL is:

- `http://13.233.119.169:3001/api`

Then verify:

- Login with `demo@skillpilot.ai / Password123!` succeeds
- Register from app succeeds
- No `Internal server error` shown for valid auth
