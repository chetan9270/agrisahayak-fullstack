# AgriSahayak AI service

FastAPI service for multilingual (English, Hindi, Marathi) agricultural advice.
Node/Express owns users, farms and scheme rules; this service owns only AI.

## What works, and what you must supply

| Capability | Runs on | You supply | Tests |
|---|---|---|---|
| /chat, /advisory | Gemini, with local embeddings and FAISS | Trusted PDFs, API key | Logic, with fakes |
| /leaf-analysis | Gemini | API key | Validation and reply handling, with a fake |
| /transcribe, /voice | Gemini | API key | Audio validation, with a fake transcript |
| /synthesize | Gemini TTS | API key | Error case and a fake |
| OCR | Local Tesseract | Tesseract with eng, hin, mar | Not tested |

No real Gemini call has been made while building this.

**Data leaves your machine:** questions, retrieved passages, leaf photos and audio are sent to
Google. On the free tier Google may use this content to improve its products. Tell farmers,
get their consent, and use a paid tier for sensitive data. Check current terms and limits in
AI Studio.

## Setup (Windows PowerShell)

Install Python 3.12 (64-bit) and create a key at https://aistudio.google.com/apikey.

    py -3.12 -m venv .venv
    Set-ExecutionPolicy -Scope Process RemoteSigned
    .\.venv\Scripts\Activate.ps1
    python -m pip install --upgrade pip
    pip install -r requirements.txt
    Copy-Item .env.example .env
    notepad .env          # set GEMINI_API_KEY

No GPU is needed. Only the embedding model runs locally, on CPU.

## Phase 1: health and /chat

    uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
    Invoke-RestMethod http://127.0.0.1:8000/health
    # {"status":"ok"}

Use one worker: concurrency limits and loaded models are per process.
Interactive docs: http://127.0.0.1:8000/docs. /chat needs the Phase 2 index.

## Phase 2: documents and index

Copy PDFs to data\documents, then:

    python -m scripts.build_index          # downloads the embedding model the first time
    python -m scripts.build_index --ocr    # for scanned PDFs
    Invoke-RestMethod http://127.0.0.1:8000/ready
    # {"status":"ready","checks":{"index":true,"gemini":true}}   (503 if not ready)

Read the warnings. Image-only or header-only pages are reported and not indexed.
Hindi/Marathi PDFs made with legacy fonts (Kruti Dev, etc.) extract as gibberish that the
check cannot detect; inspect the text or OCR them.
For OCR on Windows install Tesseract (UB Mannheim build) with Hindi and Marathi data and set
TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe

Send non-English text as UTF-8 bytes (Windows PowerShell 5.1 otherwise corrupts it):

    $json = @{ question = "टोमॅटोला किती वेळा पाणी द्यावे?" } | ConvertTo-Json
    Invoke-RestMethod http://127.0.0.1:8000/chat -Method Post -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($json))

Save scripts containing Devanagari as "UTF-8 with BOM".

## Phase 3: /advisory contract

POST /advisory, application/json. All fields are required. language is exactly
English, Hindi or Marathi. question is at most 2000 characters.

    {"crop":"Tomato","growthStage":"Flowering","district":"Nashik","state":"Maharashtra",
     "question":"How often should I water the crop?","language":"Marathi"}

200 response (shape; text depends on your documents):

    {"answer":"<text in the requested language, citing [S1]>",
     "language":"Marathi",
     "evidenceStatus":"sufficient",
     "reason":null,
     "sources":[{"sourceId":"S1","title":"<title>","filename":"<file>.pdf","page":3,
                 "score":0.61,"excerpt":"<first 240 characters>"}],
     "missingContext":["soilType","recentWeather","irrigationMethod"]}

- evidenceStatus "insufficient": answer is a fixed safe message. reason is one of
  no_relevant_passages, model_reported_insufficient, unverified_quantity, wrong_language.
- sources are the passages retrieved and given to the model. They are not proof that every
  sentence is supported.
- missingContext is a keyword-based hint about what to ask the farmer next.
- district and state are given to the model as context; there is no live weather or location data.

/chat keeps {"question"} -> {"answer"}; its language is detected from the question.

## Phase 4: leaf analysis

    curl.exe -F "image=@C:\photos\leaf.jpg" -F "crop=Tomato" -F "language=English" http://127.0.0.1:8000/leaf-analysis

language is optional and applies to visibleSymptoms. Response shape:

    {"status":"prediction","crop":"Tomato","supportedCrops":["..."],"modelVersion":"gemini-3.8-flash",
     "predictions":[{"disease":"<name>","score":null}],"visibleSymptoms":"<text or null>",
     "message":"This is an unverified AI visual guess, not a diagnosis. ..."}

score is null because Gemini gives no calibrated probability. status is "uncertain" for unclear
or non-leaf photos, and "unsupported_crop" for crops outside supportedCrops. Gemini can be
confidently wrong: test on labelled field photos before farmers rely on it.

## Phase 5: voice

    curl.exe -F "audio=@q.wav" -F "language=Marathi" http://127.0.0.1:8000/transcribe
    curl.exe -F "audio=@q.wav" -F "language=Hindi" -F "crop=Tomato" -F "growthStage=Flowering" -F "district=Nashik" -F "state=Maharashtra" -F "speak=true" http://127.0.0.1:8000/voice

    '{"text":"Check the soil before watering.","language":"English"}' | Set-Content tts.json
    curl.exe -H "Content-Type: application/json" -d "@tts.json" -o out.wav http://127.0.0.1:8000/synthesize

/voice with speak=true also returns answerAudioBase64 (WAV), or null if speech output fails.
Check transcripts and pronunciation with your own recordings, especially Marathi.

## Errors

    {"error":{"code":"...","message":"..."}}

401 bad service key, 413 too large or long, 415 wrong format, 422 invalid input,
503 dependency unavailable or busy, 504 timeout.

## Phase 6: tests

    pytest -q          # uses no API key or quota

Then check real multilingual retrieval: ask the same questions in all three languages with your
documents. If good passages are missed, lower MIN_SCORE; if unrelated ones appear, raise it.
Rebuild the index after changing the embedding model or chunk settings.

## Accuracy and limits

Have a fluent speaker and an agronomist review answers. The quantity check rejects dose-like
numbers that do not occur in the retrieved text. It does not verify that a number belongs to
the right crop, chemical or stage, and does not catch doses written in words.
A 503 gemini_rate_limited means the project's quota was reached.

## Deployment

- Same machine as Node: bind to 127.0.0.1 and do not open port 8000 in the firewall.
- Separate machines: private network or VPN only, no public address, TLS at a reverse proxy,
  firewall allowing only the Node server.
- Set APP_ENV=production and a random SERVICE_API_KEY (this disables /docs); give Node the
  same value as AI_SERVICE_KEY. /ready needs the header; /health does not.

    python -c "import secrets; print(secrets.token_urlsafe(48))"

- Rate-limit per user in Express. Do not let browsers call this service.
- Logs contain request IDs, paths, statuses and timings, not questions or uploads.

See integration\agriAiClient.js for the Express route. For uploads:

    const { callAi, toForm } = require("./agriAiClient");
    const upload = require("multer")({ storage: require("multer").memoryStorage(),
                                       limits: { fileSize: 5 * 1024 * 1024 } });
    router.post("/leaf", requireAuth, upload.single("image"), async (req, res, next) => {
      try { res.json(await callAi("/leaf-analysis", { form: toForm("image", req.file, { crop: req.body.crop }) })); }
      catch (e) { next(e); }
    });
