# e-TANOD AI service (FastAPI)

Writes the **AI situation brief** shown on the admin dashboard's
Official Reports screen. It receives the incident context gathered by the
backend API (`POST /brief`) and answers with:

- **`mode: "ai"`** — a brief written by a language model, when one is configured.
- **`mode: "fallback"`** — a deterministic data draft built from the same
  figures, when no API key is set or the model is unreachable. The dashboard
  labels it "Data draft", so a demo never fails just because there is no key.

## Run it

From the repository root (creates a `.venv` on first run):

```powershell
./dev-ai.ps1
```

Or manually:

```powershell
cd ai-service
python -m venv .venv          # first run only
.venv\Scripts\pip install fastapi uvicorn
.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The runtime needs only `fastapi` and `uvicorn`. The other packages in
`requirements.txt` (scikit-learn, pandas, mysql-connector) are for the future
clustering/chatbot work and are not required to run this service.

## Optional: real AI text (free tier)

The service calls any OpenAI-compatible chat-completions endpoint. Without a
key it simply returns the data draft. With a free-tier key (Google Gemini,
Groq, OpenRouter `:free` models, and others have standing free tiers):

```powershell
$env:LLM_API_KEY  = "your-free-key"
$env:LLM_BASE_URL = "https://api.groq.com/openai/v1"   # default
$env:LLM_MODEL    = "openai/gpt-oss-120b"              # default
./dev-ai.ps1
```

- `LLM_API_KEY` — bearer key. **Never commit it**; put it in the repo-root
  `.env` (gitignored, auto-loaded by `dev-ai.ps1`) or set it for the session only.
- `LLM_BASE_URL` — OpenAI-compatible base URL (must expose `/chat/completions`).
- `LLM_MODEL` — model id on that endpoint.

Prompt rules: the model may only use numbers present in the data, must not
invent casualties or costs, and must keep the brief under 220 words.

## Endpoints

- `GET /health` → `{"status": "ok"}`
- `POST /brief` → `{ mode, model, brief, generatedAt, note }`

Request body is the situation context built by the backend
(`SituationContext` in `backend-api/Models/AdminDtos.cs`): barangay, period,
totals, zone/disaster/priority breakdowns, clusters, recent report metadata,
census totals and vulnerable-resident counts. Free-text report descriptions
and resident identifiers are excluded before the context is sent to this
service. When an external model is configured, the remaining context is sent
to that provider; the dashboard discloses this and asks the administrator to
confirm first.

## Demo data note

Context data comes from the synthetic seed data. Do not point this service at
real resident data while it calls a third-party model.
