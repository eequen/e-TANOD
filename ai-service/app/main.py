"""e-TANOD AI service.

POST /brief receives the situation context gathered by the backend API and
returns a situation brief: written by a language model when one is configured,
or as a deterministic data draft when no model is available.
"""

from fastapi import FastAPI

from .brief import generate_brief
from .schemas import BriefResponse, SituationContext

app = FastAPI(title="e-TANOD AI Service", version="1.0.0")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/brief", response_model=BriefResponse)
def brief(context: SituationContext) -> BriefResponse:
    return generate_brief(context)
