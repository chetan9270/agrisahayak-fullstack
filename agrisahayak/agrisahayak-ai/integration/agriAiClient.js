// Node 18+. Used by Express after it has authenticated the user and checked farm ownership.
const express = require("express");

const BASE = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";
const KEY = process.env.AI_SERVICE_KEY || "";

async function callAi(path, { json, form, timeoutMs = 180000 } = {}) {
  const headers = {};
  if (KEY) headers["X-Service-Key"] = KEY;
  if (json) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + path, {
    method: "POST",
    headers,
    body: json ? JSON.stringify(json) : form,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error?.message || "AI service error");
    err.status = res.status;
    err.code = body.error?.code;
    throw err;
  }
  return res.json();
}

// file is a multer memoryStorage file: upload.single("image") or upload.single("audio")
function toForm(fieldName, file, fields) {
  const form = new FormData();
  form.append(fieldName, new Blob([file.buffer], { type: file.mimetype }), "upload");
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return form;
}

// Mount behind your JWT middleware: app.use("/api/ai", requireAuth, aiRouter)
const aiRouter = express.Router();
aiRouter.post("/advisory", express.json(), async (req, res) => {
  try {
    // Prefer loading crop and location from a farm the user owns, not from the client.
    const { crop, growthStage, district, state, question, language } = req.body;
    res.json(await callAi("/advisory", { json: { crop, growthStage, district, state, question, language } }));
  } catch (err) {
    res.status(err.status === 422 ? 400 : err.status === 401 ? 502 : err.status || 502)
      .json({ message: err.status ? err.message : "AI service is unreachable" });
  }
});

module.exports = { aiRouter, callAi, toForm };
