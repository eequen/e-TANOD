"""e-TANOD AI service.

POST /brief receives the situation context gathered by the backend API and
returns a situation brief; POST /broadcast receives a compose-alert target
(zone resolved from the coordinates plus aggregate reach) and returns a draft
title and message. Both are written by a language model when one is
configured, or built as deterministic data drafts when no model is available.
"""

from fastapi import FastAPI

from .brief import generate_brief
from .broadcast import generate_draft
from .schemas import BriefResponse, BroadcastContext, BroadcastDraft, SituationContext

app = FastAPI(title="e-TANOD AI Service", version="1.0.0")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/brief", response_model=BriefResponse)
def brief(context: SituationContext) -> BriefResponse:
    return generate_brief(context)


@app.post("/broadcast", response_model=BroadcastDraft)
def broadcast(context: BroadcastContext) -> BroadcastDraft:
    return generate_draft(context)
