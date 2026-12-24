# AgriSahayak AI: main backend

Node.js/Express (CommonJS) + MongoDB backend for users, farms, permissions and farmer-facing features. It calls your existing AI service and does not change it.

## Folder structure

```
agrisahayak-backend/
├── docs/
│   └── POSTMAN.md
├── scripts/
│   ├── promote-admin.js
│   └── seed-fictional-schemes.js
├── src/
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── controllers/
│   │   ├── advisoryController.js
│   │   ├── authController.js
│   │   ├── farmController.js
│   │   ├── healthController.js
│   │   ├── leafController.js
│   │   ├── schemeController.js
│   │   └── voiceController.js
│   ├── docs/
│   │   └── openapi.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   ├── farmAccess.js
│   │   ├── rateLimiters.js
│   │   ├── requestContext.js
│   │   ├── upload.js
│   │   └── validator.js
│   ├── models/
│   │   ├── ChatHistory.js
│   │   ├── Farm.js
│   │   ├── LeafAnalysis.js
│   │   ├── OtpChallenge.js
│   │   ├── PendingRegistration.js
│   │   ├── Scheme.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminSchemeRoutes.js
│   │   ├── authRoutes.js
│   │   ├── farmRoutes.js
│   │   ├── healthRoutes.js
│   │   └── schemeRoutes.js
│   ├── services/
│   │   ├── ai/
│   │   │   ├── chatAdapter.js
│   │   │   ├── httpError.js
│   │   │   ├── imageAdapter.js
│   │   │   └── speechAdapter.js
│   │   ├── advisoryService.js
│   │   ├── authService.js
│   │   ├── eligibilityService.js
│   │   ├── farmService.js
│   │   ├── fileInspector.js
│   │   ├── otpService.js
│   │   ├── tokenService.js
│   │   └── twilioService.js
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── constants.js
│   │   ├── logger.js
│   │   ├── phone.js
│   │   └── response.js
│   ├── app.js
│   └── server.js
├── tests/
│   ├── helpers/
│   │   ├── fictionalSchemes.js
│   │   ├── setupEnv.js
│   │   └── testApp.js
│   ├── ai.test.js
│   ├── auth.test.js
│   ├── farm.test.js
│   └── scheme.test.js
├── .env.example
├── .gitignore
├── README.md
├── package-lock.json
└── package.json
```

## Setup (Windows PowerShell)

Requirements: Node.js 22.12 or newer, MongoDB, a Twilio Verify service.

```powershell
cd agrisahayak\backend
npm ci
Copy-Item .env.example .env
# Generate a JWT secret and paste it into .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad .env
```

### MongoDB (single server)

Install it once; on Windows it runs as a service on port 27017:

```powershell
winget install MongoDB.Server
```

No replica set or transactions are used. Farm deletion is therefore not atomic: if it fails partway, send the delete again to finish it.

### Run

```powershell
npm run dev            # or: npm start
Invoke-RestMethod http://localhost:5000/health/live
Invoke-RestMethod http://localhost:5000/health/ready   # needs MongoDB and the AI service
```

Swagger UI: `http://localhost:5000/api/docs` (JSON at `/api/docs.json`).

### Admin and test data

```powershell
npm run make-admin -- +919876543210   # the user must have registered and verified first
npm run seed:fictional                # FICTIONAL schemes, refused when NODE_ENV=production
```

## Tests

```powershell
npm test
```

Twilio and all AI calls are mocked. Tests use a real temporary MongoDB server through `mongodb-memory-server`, so the first run downloads a MongoDB binary and needs internet access. To use an installed binary instead, set `$env:MONGOMS_SYSTEM_BINARY` to the path of `mongod.exe` and `$env:MONGOMS_VERSION` to its version.

## Responses

```json
{ "success": true, "message": "...", "data": {} }
{ "success": false, "message": "...", "errors": [] }
```

Every response carries `X-Request-Id`.

## API routes

| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register | public |
| POST | /api/auth/otp/request | public |
| POST | /api/auth/otp/verify | public |
| GET | /api/auth/me | user |
| POST | /api/auth/logout | user |
| POST, GET | /api/farms | user |
| GET, PATCH, DELETE | /api/farms/:id | owner |
| POST | /api/farms/:id/advisory | owner |
| POST | /api/farms/:id/schemes/check | owner |
| POST | /api/farms/:id/leaf-analysis | owner |
| GET | /api/farms/:id/leaf-analyses | owner |
| GET | /api/farms/:id/leaf-analyses/:analysisId | owner |
| POST | /api/farms/:id/voice-advisory | owner |
| GET | /api/schemes, /api/schemes/:id | user |
| POST | /api/admin/schemes | admin |
| PATCH | /api/admin/schemes/:id | admin |
| POST | /api/admin/schemes/:id/deactivate | admin |
| GET | /health/live, /health/express | public, liveness |
| GET | /health/ready, /health/mongodb, /health/ai | public, readiness |

Admins also see only their own farms. Scheme endpoints require a login.

## Authentication

1. `register` sends an OTP and returns a `registrationId`. Details are held in a temporary collection, so no user exists yet and nothing protected is reachable.
2. `otp/verify` with `mobile`, `code` and `registrationId` creates the user and returns a JWT.
3. Existing users call `otp/request`, then `otp/verify` without `registrationId`.

- Limits per number: 60 seconds between sends, 5 sends per hour, 5 attempts per code. There are also per-IP limits.
- A verified code is consumed atomically, so it cannot be replayed.
- **Logout signs the user out on all devices.** It increments `tokenVersion`, which invalidates every token issued earlier.
- `isEmailVerified` stays `false`; a mobile OTP says nothing about email.
- Register and OTP request respond the same way for new and existing numbers.

Known trade-offs:

- A person who has proved ownership of a new number gets `409` if the email is already taken, which reveals that the email is in use. Email verification would be needed to remove this.
- Because limits are per number, someone who knows a number can temporarily use up its OTP quota.

## Farms and deletion

Farm fields: `farmerName`, `district`, `state`, `crops[]`, `language` (English, Hindi, Marathi) and optionally `landArea`, `landAreaUnit` (hectare, acre, guntha), `irrigationType`, `soilType`.

**Preventing records during deletion:** the farm is marked `deleting` before anything is removed. `createFarmRecord` checks this before and after inserting, and removes its own record if a deletion started. A crash at exactly that moment could leave one orphan record. Add new farm-related models to `RELATED_MODELS`.

## Integration contracts

Unconfigured adapters return `503`. Upstream timeouts return `504`, unreachable services `503`, and invalid or failed responses `502`.

### Chat (existing)

`POST {AI_SERVICE_URL}/chat`

```json
{ "question": "Location: Nashik, Maharashtra. Crop: Tomato. Growth stage: Flowering.\nQuestion: How often should I water?\nPlease answer in Marathi." }
```

Response: `{ "answer": "..." }`

Only farm context is sent, never names or phone numbers. The requested language is an instruction in the question, so whether the answer uses it depends on your service. Responses always state `sourceBacked: false` because the contract returns no sources.

### Image analysis (`IMAGE_ANALYSIS_URL`, full URL)

Request: `multipart/form-data` with `image` (JPEG, PNG or WEBP) and `crop`.

```json
{ "supported": true, "predictions": [{ "disease": "Early blight", "score": 0.82 }], "modelVersion": "leaf-1.0" }
```

Scores are 0 to 1. For an unsupported crop return `{ "supported": false, "predictions": [] }`. A top score below `LEAF_CONFIDENCE_THRESHOLD` is flagged `lowConfidence`.

### Speech to text (`STT_URL`)

Request: `multipart/form-data` with `audio` and `language` (`en`, `hi`, `mr`). Response: `{ "transcript": "..." }`. Transcripts are cut at 1000 characters.

### Text to speech (`TTS_URL`)

Request: `{ "text": "...", "language": "mr" }`. Response: `{ "audioBase64": "...", "contentType": "audio/mpeg" }`.

Both speech services receive `Authorization: Bearer {SPEECH_API_KEY}` when a key is set. A commercial provider with a different API needs a small wrapper or an edit to `speechAdapter.js`.

Voice behavior: without `STT_URL` the endpoint returns `503`. Without `TTS_URL` it returns text with `audio: null` and `audioStatus: "not_configured"`. If a configured TTS service fails, the whole request fails and nothing is saved.

## Uploads

- Images: 5 MB by default, fully decoded to confirm they are real images.
- Audio: 10 MB by default (WAV, MP3, OGG, WEBM, M4A). Only the container signature is checked; the speech service does the decoding.
- Ownership is checked before the upload is read. Crop membership can only be checked after the multipart body is parsed, and happens before the file is inspected or sent anywhere.
- Temporary files are removed on success and failure. A process crash can leave `agri-*` files in the OS temp folder.

## Eligibility rules

Rules are combined with AND. Any failed rule gives `ineligible`; otherwise any missing field gives `needs_information`; otherwise `eligible`. The scheme region is checked as a rule. The application window (`open`, `closed`, `not_yet_open`) is reported separately. Without `schemeId`, the check covers active national schemes and those in the farm's state. Results are preliminary and are not government approval.

| Field | Operators |
|---|---|
| state, district, irrigationType, soilType | eq, neq, in, not_in |
| crops | contains_any |
| landAreaHectares | eq, gte, lte, between |

Text matching ignores case but not spelling. Enter only rules you have checked against the official source, and set `lastVerifiedDate`.

## Deployment notes

- Set `NODE_ENV=production`, use MongoDB with authentication and backups, and keep secrets in a secret manager.
- Terminate HTTPS at a reverse proxy and set `TRUST_PROXY` to the number of proxies, or per-IP limits will be wrong.
- Rate limits are held in memory per process. Use a shared store before running several instances.
- Use `/health/live` for restarts and `/health/ready` for traffic routing. Readiness fails when the AI service is down; if farm features should stay available then, route on `/health/mongodb` instead.
- `/health/ai` checks only that the server answers, not that `/chat` works.
- Turn on Twilio Verify fraud protection and geographic permissions to limit SMS abuse.
- Chat history is stored for a later phase; there is no browsing API yet.
