"""Shared OpenAI-compatible chat completion call for the e-TANOD AI service.

Configuration (environment variables, never committed):
    LLM_API_KEY   - bearer key for the endpoint. Empty = every caller falls back.
    LLM_BASE_URL  - OpenAI-compatible base URL. Defaults to Groq's free tier.
    LLM_MODEL     - model id. Defaults to a model on the free tier.
"""

import json
import os
import urllib.error
import urllib.request

DEFAULT_BASE_URL = "https://api.groq.com/openai/v1"
DEFAULT_MODEL = "openai/gpt-oss-120b"
TIMEOUT_SECONDS = 60  # gpt-oss reasons before writing; allow for slow first words.


class LlmUnavailable(Exception):
    """The configured language model could not produce a usable reply."""


def model_name() -> str:
    return (os.getenv("LLM_MODEL") or DEFAULT_MODEL).strip()


def chat(system_prompt: str, user_content: str, max_tokens: int = 4000) -> str:
    api_key = (os.getenv("LLM_API_KEY") or "").strip()
    if not api_key:
        raise LlmUnavailable("LLM_API_KEY is not set")

    base_url = (os.getenv("LLM_BASE_URL") or DEFAULT_BASE_URL).strip().rstrip("/")
    payload = {
        "model": model_name(),
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
        "temperature": 0.2,
        # gpt-oss spends completion tokens on hidden reasoning before the
        # visible text; 700 truncated briefs to a heading, so callers budget
        # for the reasoning as well as the visible reply.
        "max_tokens": max_tokens,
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
        raise LlmUnavailable("LLM endpoint returned an empty reply")
    return content.strip()
