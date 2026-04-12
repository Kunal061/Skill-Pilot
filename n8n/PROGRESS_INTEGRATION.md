# n8n -> SkillPilot Live Progress + Final Result

Your backend now supports two signed webhook endpoints:

- `POST /api/webhooks/n8n/cv-analysis-progress`
- `POST /api/webhooks/n8n/cv-analysis-completed`

## 1) Important for hosted n8n
If n8n is hosted on EasyPanel and API runs locally, n8n cannot call `http://localhost:3001`.
Set a public callback base URL in API env:

```env
N8N_CALLBACK_BASE_URL=https://<public-api-domain-or-tunnel>
```

Then backend sends these fields to n8n trigger payload automatically:

- `callbackUrl`
- `progressCallbackUrl`

## 2) Progress payload shape (signed)
Send this JSON to `progressCallbackUrl` at any stage:

```json
{
  "applicationId": "app_xxx",
  "userId": "user_xxx",
  "stage": "RUNNING_AI",
  "status": "processing",
  "percent": 65,
  "message": "Running AI analysis",
  "timestamp": "2026-04-10T15:10:00.000Z"
}
```

Allowed `stage` values:

- `RECEIVED`
- `DOWNLOADING_CV`
- `EXTRACTING_TEXT`
- `RUNNING_AI`
- `PREPARING_CALLBACK`
- `SENDING_CALLBACK`
- `COMPLETED`
- `FAILED`

## 3) Final result delivery (two supported modes)
You can use either mode below:

- Mode A (classic): Send final payload to `callbackUrl` from an n8n HTTP Request node.
- Mode B (response-node): Return `callbackPayload` from the workflow via `Respond to Webhook`, and SkillPilot API will ingest it automatically.

For Mode B, return an item that includes:

```json
{
  "callbackUrl": "https://your-api.example.com/api/webhooks/n8n/cv-analysis-completed",
  "callbackPayload": {
    "applicationId": "app_xxx",
    "userId": "user_xxx",
    "status": "success",
    "analysis": {}
  },
  "callbackPayloadRaw": "{\"applicationId\":\"app_xxx\",\"userId\":\"user_xxx\",\"status\":\"success\",\"analysis\":{}}"
}
```

## 4) Signature
For both progress and final callback:

- HMAC SHA256 over **raw JSON string body**
- Secret: `N8N_SHARED_SECRET`
- Header: `x-n8n-signature: <hex-hmac>`

## 5) Frontend behavior
Frontend now polls:

- `GET /api/applications/:id`
- `GET /api/applications/:id/progress`

It shows animated progress while processing and updates automatically when analysis is completed.
