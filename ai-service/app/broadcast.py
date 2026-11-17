"""Broadcast message drafts for the e-TANOD compose-alert screen.

Two paths, mirroring the situation brief:
1. AI path  - a configured, reachable model writes the title and message.
2. Fallback - no API key, no network, or the model fails: a deterministic
   draft is built from the same location facts so the admin is never stuck.

The prompt anchors every location phrase to the coordinates the admin drew
(purok names resolved from them, center + radius, or the drawn polygon area)
and forbids cluster codes, report tickets, and other internal identifiers.
"""

import json
import logging
import re

from .llm import LlmUnavailable, chat
from .schemas import BroadcastContext, BroadcastDraft, BroadcastLocation

MAX_NOTE_LENGTH = 300
MAX_TITLE = 150
MAX_MESSAGE = 1000
# Resident-facing text must never leak internal identifiers, even if the model
# was told not to include them.
_INTERNAL_CODE = re.compile(r"\bcluster\b|\bC-\d{3}\b|\bT-\d+\b", re.IGNORECASE)
logger = logging.getLogger(__name__)


def describe_location(location: BroadcastLocation) -> str:
    """One resident-readable phrase for where the alert applies."""
    puroks = ", ".join(location.puroks[:2]) if location.puroks else ""
    if location.type == "purok":
        return puroks or "the selected purok"
    if location.type == "circle" and location.center_lat is not None and location.center_lng is not None:
        radius = f"{location.radius_m:.0f} meters" if location.radius_m else "the set radius"
        phrase = f"households within {radius} of {location.center_lat:.5f}, {location.center_lng:.5f}"
        return f"{phrase} ({puroks})" if puroks else phrase
    phrase = f"the marked zone of about {location.area_km2:.2f} km2"
    return f"{phrase} ({puroks})" if puroks else phrase


def describe_place(location: BroadcastLocation) -> str:
    """Short place label for titles: purok names when known, else the coordinates/area."""
    if location.puroks:
        names = ", ".join(location.puroks[:2])
        return f"{names} and nearby areas" if len(location.puroks) > 2 else names
    if location.type == "circle" and location.center_lat is not None and location.center_lng is not None:
        return f"the zone at {location.center_lat:.5f}, {location.center_lng:.5f}"
    if location.type == "polygon":
        return f"the {location.area_km2:.2f} km2 zone"
    return "the selected zone"


def build_system_prompt(context: BroadcastContext) -> str:
    location = context.location
    purok_text = ", ".join(location.puroks) if location.puroks else "none resolved"
    lines = [
        f"- Target type: {location.type}",
        f"- Covered puroks (resolved from the coordinates): {purok_text}",
    ]
    if location.type == "circle" and location.center_lat is not None and location.center_lng is not None:
        radius = f"{location.radius_m:.0f}" if location.radius_m else "set"
        lines.append(f"- Center coordinates: {location.center_lat:.5f}, {location.center_lng:.5f}; radius: {radius} meters")
    if location.type == "polygon":
        lines.append(f"- Drawn polygon of about {location.area_km2:.2f} square kilometers")
    lines.append(f"- Reach: {location.households} households / {location.residents} residents")
    if context.incidents:
        counts = ", ".join(f"{count} {kind.lower()}" for kind, count in context.incidents.items())
        lines.append(f"- Open incident reports inside the zone: {counts}")
    else:
        lines.append("- Open incident reports inside the zone: none recorded")
    facts = "\n".join(lines)

    return f"""You are the broadcast writer for e-TANOD, a barangay-based casualty reporting system for Barangay {context.barangay or "Tabangao Ambulong"}, {context.city or "Batangas City"}, {context.province or "Batangas"}, Philippines.

You receive one alert kind, the target location resolved from map coordinates, and aggregate reach, for a single broadcast that residents will read on their phones.

Alert kind guidance:
- Evacuate: urgent; tell residents to proceed to the barangay evacuation center now and bring essential documents.
- Advisory: precautionary; tell them to stay alert, secure loose items, and wait for barangay updates.
- All clear: conditions have improved; residents may return home carefully and report damage to the barangay hall.

Location facts:
{facts}

Location rules (critical):
- Describe the location precisely using ONLY the facts above. Name the covered puroks, and for a circle also give "within <radius> meters of <lat>, <lng>"; for a polygon give the area in square kilometers.
- Never mention clusters, cluster codes, report tickets, or any internal system identifiers.
- If more than two puroks are listed, name the first two and add "and nearby areas".

Content rules:
- If incident counts are given, you may name the hazard from them (for example "due to flooding in the area"); otherwise do not name a specific calamity.
- Use only the numbers above; never invent casualties, wind speeds, storm names, times, or landmarks.
- Title at most 90 characters on one line; message at most 380 characters, plain text with no markdown, no emoji, and no line breaks.
- Clear Philippine English a resident can read on a phone.
- This is demo data for a class project: do not claim it is verified real-world information.

Reply with only JSON: {{"title": "...", "message": "..."}}"""


def _extract_json(text: str) -> dict:
    """Pull the JSON object out of a model reply (tolerates ```json fences)."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        parts = cleaned.split("```")
        cleaned = parts[1] if len(parts) >= 2 else cleaned
        if cleaned.lstrip().lower().startswith("json"):
            cleaned = cleaned.lstrip()[4:]
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start < 0 or end <= start:
        raise LlmUnavailable("the model reply did not contain a JSON object")
    try:
        payload = json.loads(cleaned[start : end + 1])
    except json.JSONDecodeError as error:
        raise LlmUnavailable("the model reply was not valid JSON") from error
    if not isinstance(payload, dict):
        raise LlmUnavailable("the model reply was not a JSON object")
    return payload


def call_llm(context: BroadcastContext) -> "tuple[str, str]":
    user_content = "Broadcast situation (JSON):\n" + json.dumps(
        json.loads(context.model_dump_json(by_alias=True)), indent=2
    )
    reply = chat(build_system_prompt(context), user_content, max_tokens=2000)
    payload = _extract_json(reply)
    title = str(payload.get("title") or "").strip()
    message = str(payload.get("message") or "").strip()
    if not title or not message:
        raise LlmUnavailable("the model reply was missing a title or message")
    if _INTERNAL_CODE.search(title) or _INTERNAL_CODE.search(message):
        raise LlmUnavailable("the model reply referenced internal report codes")
    return title[:MAX_TITLE], message[:MAX_MESSAGE]


def build_fallback_draft(context: BroadcastContext) -> "tuple[str, str]":
    where = describe_location(context.location)
    place = describe_place(context.location)
    if context.kind == "Evacuate":
        title = f"Evacuation order — {place}"
        message = (
            f"Proceed to the barangay evacuation center now and bring your essential documents. "
            f"This order covers {where}."
        )
    elif context.kind == "All clear":
        title = f"All clear — {place}"
        message = (
            f"Conditions have improved and the area may return to normal activities. "
            f"Report any damage to the barangay hall. This all-clear covers {where}."
        )
    else:
        title = f"Advisory — {place}"
        message = (
            f"Stay alert and take precautions: secure loose items, prepare emergency supplies, "
            f"and wait for barangay updates. This advisory covers {where}."
        )
    return title[:MAX_TITLE], message[:MAX_MESSAGE]


def generate_draft(context: BroadcastContext) -> BroadcastDraft:
    try:
        title, message = call_llm(context)
        return BroadcastDraft(title=title, message=message, note=None)
    except LlmUnavailable:
        logger.exception("AI broadcast draft failed; returning a data draft.")
        title, message = build_fallback_draft(context)
        note = "The draft could not be written on this attempt; showing a template draft for the selected zone."
        return BroadcastDraft(title=title, message=message, note=note[:MAX_NOTE_LENGTH])
