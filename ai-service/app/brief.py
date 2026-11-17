"""Situation-brief generation for e-TANOD.

Two paths:
1. AI path  - an OpenAI-compatible chat completions endpoint is configured and
   reachable, so the brief is written by the language model.
2. Fallback - no API key, no network, or the model fails: a deterministic data
   draft is built from the same figures so officials always get a brief.

Configuration (environment variables, never committed):
    LLM_API_KEY   - bearer key for the endpoint. Empty = fallback mode.
    LLM_BASE_URL  - OpenAI-compatible base URL. Defaults to Groq's free tier.
    LLM_MODEL     - model id. Defaults to a model on the free tier.
"""

import json
import logging
import os
import urllib.error
import urllib.request
from datetime import datetime, timezone

from .schemas import BriefResponse, SituationContext

DEFAULT_BASE_URL = "https://api.groq.com/openai/v1"
DEFAULT_MODEL = "openai/gpt-oss-120b"
TIMEOUT_SECONDS = 60  # gpt-oss reasons before writing; allow for slow first words.
MAX_NOTE_LENGTH = 300
logger = logging.getLogger(__name__)


class LlmUnavailable(Exception):
    """The configured language model could not produce a usable brief."""


def _model_name() -> str:
    return (os.getenv("LLM_MODEL") or DEFAULT_MODEL).strip()


def build_system_prompt(context: SituationContext) -> str:
    return f"""You are the situation-brief writer for e-TANOD, a barangay-based casualty reporting system for Barangay {context.barangay or "Tabangao Ambulong"}, {context.city or "Batangas City"}, {context.province or "Batangas"}, Philippines.

You receive aggregate incident statistics, affected zones, incident clusters and recent report metadata for a date range chosen by a barangay official. Free-text report descriptions and resident identifiers are excluded.

Write an official situation report that a barangay official can read aloud in a meeting. Use exactly this structure:

Situation Overview:
One paragraph of three to five sentences narrating the period in plain words: how many reports came in and how far verification has gone, how many families and persons are affected, and where the incidents are concentrated. Weave the numbers into the sentences instead of listing them.

Critical Points:
Four to six bullet lines for the most important things to address. Name the places residents know (purok or zone) and say what happened there; mention a cluster only together with its area, for example "5 flood incidents in Purok 1 (Cluster C-003)". Include the verification backlog and affected vulnerable groups when the data shows them.

Recommended Actions:
Three to five bullet lines of concrete steps for barangay officials.

Rules:
- Use ONLY numbers that appear in the JSON. Never invent casualties, deaths, injuries or costs.
- If a figure is not in the data, write "none reported" instead of guessing.
- Keep the whole report under 240 words.
- Plain text only: no markdown, no tables, no code blocks. Paragraphs separated by one blank line, every bullet line starts with "- ", and each section heading stands alone on its own line ending with a colon.
- Neutral official tone, Philippine English, words a resident can understand; never leave a cluster code or other jargon unexplained.
- This is demo data for a class project: do not claim it is verified real-world information."""


def call_llm(context: SituationContext) -> str:
    api_key = (os.getenv("LLM_API_KEY") or "").strip()
    if not api_key:
        raise LlmUnavailable("LLM_API_KEY is not set")

    base_url = (os.getenv("LLM_BASE_URL") or DEFAULT_BASE_URL).strip().rstrip("/")
    payload = {
        "model": _model_name(),
        "messages": [
            {"role": "system", "content": build_system_prompt(context)},
            {
                "role": "user",
                "content": "Situation data (JSON):\n"
                + json.dumps(json.loads(context.model_dump_json(by_alias=True)), indent=2),
            },
        ],
        "temperature": 0.2,
        # gpt-oss spends completion tokens on hidden reasoning before the
        # visible text; 700 truncated briefs to a heading, so budget for
        # the reasoning as well as the <=240-word report.
        "max_tokens": 4000,
    }
    request = urllib.request.Request(
        base_url + "/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            # Groq sits behind Cloudflare, which rejects urllib's default
            # "Python-urllib/3.x" user agent with error 1010 before auth.
            "User-Agent": "e-tanod-ai-service/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            body = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:160]
        raise LlmUnavailable(f"LLM endpoint returned HTTP {error.code}: {detail}") from error
    except (urllib.error.URLError, OSError) as error:
        raise LlmUnavailable(f"LLM endpoint unreachable ({error})") from error

    try:
        content = body["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as error:
        raise LlmUnavailable("LLM endpoint returned an unexpected response shape") from error
    if not isinstance(content, str) or not content.strip():
        raise LlmUnavailable("LLM endpoint returned an empty brief")
    return content.strip()


def _pretty_date(value: str) -> str:
    for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(value[: len(fmt) + 2], fmt).strftime("%d %b %Y")
        except ValueError:
            continue
    return value or "-"


def build_fallback_brief(context: SituationContext) -> str:
    totals = context.totals
    period = context.period
    disaster = period.disaster if period.disaster and period.disaster != "All" else "all calamities"
    window = f"from {_pretty_date(period.date_from)} to {_pretty_date(period.date_to)}"

    overview = ["Situation Overview:"]
    if totals.counted == 0:
        overview.append(
            f"No counted incident reports were recorded for {disaster} {window}. "
            "All affected figures below are none reported."
        )
    else:
        overview.append(
            f"{totals.counted} incident reports were recorded for {disaster} {window}: "
            f"{totals.verified} verified, {totals.pending} still for verification and {totals.resolved} resolved, "
            f"while {totals.rejected} were rejected. An estimated {totals.affected_families} families "
            f"({totals.affected_persons} persons) linked to census households are affected, "
            f"with {totals.active_clusters} active incident clusters."
        )
        priority_mix = ", ".join(f"{item.reports} {item.key}" for item in context.by_priority)
        if priority_mix:
            overview.append(f"Reports are graded {priority_mix}.")

    critical = ["", "Critical Points:"]
    hotspots = [zone for zone in context.by_zone if zone.reports > 0]
    if hotspots:
        for zone in hotspots[:3]:
            latest = next(
                (report for report in context.recent_reports if (report.zone or "-") == zone.key),
                None,
            )
            suffix = f", with {latest.ticket} ({latest.disaster_type or 'Other'}) the latest" if latest else ""
            critical.append(
                f"- {zone.key} recorded {zone.reports} reports, {zone.pending} still for verification{suffix}."
            )
    else:
        critical.append("- No affected zone was recorded in this period.")
    for cluster in context.clusters[:3]:
        where = f" in {cluster.zone}" if cluster.zone else ""
        critical.append(
            f"- Cluster {cluster.cluster_id}{where}: {cluster.report_count} "
            f"{cluster.disaster_type or 'incident'} reports, {cluster.status.lower()}."
        )

    actions = ["", "Recommended Actions:"]
    if totals.counted == 0:
        actions.append("- Keep preparedness monitoring in place; no counted reports in this period.")
        actions.append("- Injury and evacuation figures are not collected by the app; confirm them manually.")
    else:
        if totals.pending > 0:
            red = next((report for report in context.recent_reports if report.priority == "Red"), None)
            detail = f", starting with {red.ticket}" if red else ""
            actions.append(f"- Verify the {totals.pending} reports still pending verification{detail}.")
        if hotspots:
            actions.append(
                f"- Focus validation and response on {hotspots[0].key}, the zone with the most reports."
            )
        vulnerable = context.vulnerable_affected
        if vulnerable.seniors or vulnerable.pwd:
            parts = []
            if vulnerable.seniors:
                parts.append(f"{vulnerable.seniors} senior citizens")
            if vulnerable.pwd:
                parts.append(f"{vulnerable.pwd} PWDs")
            actions.append(f"- Check on the {' and '.join(parts)} recorded in affected households.")
        if context.clusters:
            ids = ", ".join(cluster.cluster_id for cluster in context.clusters[:3])
            actions.append(f"- Prioritise {ids} for verification and zone advisory.")
        actions.append("- Injury and evacuation figures are not collected by the app; confirm them manually.")

    return "\n".join(overview + critical + actions)


def generate_brief(context: SituationContext) -> BriefResponse:
    generated_at = datetime.now(timezone.utc).isoformat()
    try:
        return BriefResponse(
            mode="ai",
            model=_model_name(),
            brief=call_llm(context),
            generated_at=generated_at,
            note=None,
        )
    except LlmUnavailable:
        logger.exception("AI brief generation failed; returning a data draft.")
        note = "The brief could not be written on this attempt; showing a data draft based on the same figures."
        return BriefResponse(
            mode="fallback",
            model=None,
            brief=build_fallback_brief(context),
            generated_at=generated_at,
            note=note[:MAX_NOTE_LENGTH],
        )
