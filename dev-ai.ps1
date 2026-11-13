# ============================================================
# e-TANOD AI service runner (port 8000)
#
# WHAT IT DOES:
#   Starts the FastAPI ai-service that writes the AI situation brief
#   shown on the admin dashboard's Official Reports screen.
#
# HOW TO USE (VS Code terminal):
#   1. ./dev-ai.ps1
#   2. Leave this window open while using the dashboard.
#   3. Stop with Ctrl+C.
#
# OPTIONAL - for AI-written briefs instead of the automatic data draft:
#   Put LLM_API_KEY=... in a .env file next to this script (gitignored,
#   loaded automatically on every run), or set it for this session only:
#     $env:LLM_API_KEY = "your-free-key"
#     $env:LLM_BASE_URL = "https://api.groq.com/openai/v1"    # default
#     $env:LLM_MODEL    = "openai/gpt-oss-120b"               # default
#   See ai-service/README.md. Without a key the service still works
#   and returns a data draft built from the same figures, so the demo
#   never fails.
# ============================================================
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$aiDir = Join-Path $root "ai-service"
$venv = Join-Path $aiDir ".venv"
$venvPython = Join-Path $venv "Scripts\python.exe"

# Load repo-root .env (gitignored) so secrets like LLM_API_KEY survive
# between sessions. Explicit session env vars still win over the file.
$envFile = Join-Path $root ".env"
if (Test-Path $envFile) {
  foreach ($line in Get-Content $envFile) {
    $trimmed = $line.Trim()
    if ([string]::IsNullOrWhiteSpace($trimmed) -or $trimmed.StartsWith("#")) { continue }
    $separator = $trimmed.IndexOf("=")
    if ($separator -lt 1) { continue }
    $name = $trimmed.Substring(0, $separator).Trim()
    $value = $trimmed.Substring($separator + 1).Trim().Trim('"').Trim("'")
    if (-not [string]::IsNullOrWhiteSpace($name) -and -not [Environment]::GetEnvironmentVariable($name)) {
      Set-Item -Path "Env:$name" -Value $value
    }
  }
}

Write-Host ""
Write-Host "=== e-TANOD AI service ===" -ForegroundColor Green

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
  Write-Host "  MISSING: Python 3. Install it here: https://www.python.org/downloads/" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path $venvPython)) {
  Write-Host "[1/3] Creating Python environment (first run only)..." -ForegroundColor Cyan
  & python -m venv $venv
  if ($LASTEXITCODE -ne 0) {
    Write-Host "  Could not create the Python environment." -ForegroundColor Red
    exit 1
  }
} else {
  Write-Host "[1/3] Python environment found." -ForegroundColor Gray
}

Write-Host "[2/3] Checking packages..." -ForegroundColor Cyan
& $venvPython -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('fastapi') and importlib.util.find_spec('uvicorn') else 1)"
if ($LASTEXITCODE -ne 0) {
  & $venvPython -m pip install --quiet --disable-pip-version-check fastapi uvicorn
  if ($LASTEXITCODE -ne 0) {
    Write-Host "  Could not install fastapi/uvicorn. Check your internet connection and retry." -ForegroundColor Red
    exit 1
  }
}

Write-Host "[3/3] Starting the AI service..." -ForegroundColor Cyan
Write-Host "  URL    : http://localhost:8000  (health: /health, brief: POST /brief)" -ForegroundColor Gray
if ([string]::IsNullOrWhiteSpace($env:LLM_API_KEY)) {
  Write-Host "  Mode   : data draft (set LLM_API_KEY for AI-written briefs)." -ForegroundColor Yellow
} else {
  Write-Host "  Mode   : AI-written brief (LLM_API_KEY is set)." -ForegroundColor Green
}
Write-Host "  Stop with Ctrl+C." -ForegroundColor Gray

Set-Location $aiDir
& $venvPython -m uvicorn app.main:app --host 127.0.0.1 --port 8000
