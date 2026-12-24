# AgriSahayak AI

`backend/` is the Node.js API (port 5000). `frontend/` is the React app (port 3000).

## Install once (Windows PowerShell)

```powershell
winget install OpenJS.NodeJS.LTS
winget install MongoDB.Server      # single server, runs as a service on 27017
```

## Backend (first terminal)

```powershell
cd agrisahayak\backend
npm ci
Copy-Item .env.example .env
notepad .env      # set JWT_SECRET (32+ characters) and the three TWILIO_ values
npm run dev
```

## Frontend (second terminal)

```powershell
cd agrisahayak\frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:3000. Start your Python AI service on port 8000 for advice.
Leaf check and voice need `IMAGE_ANALYSIS_URL`, `STT_URL` and `TTS_URL` in `backend/.env`; see `backend/README.md`.
