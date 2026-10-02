# ============================================================
# e-TANOD dev runner - beginner friendly (VS Code terminal)
# Mock data only. No secrets are saved in the repo.
#
# HOW TO USE (in VS Code):
#   1. Open this folder in VS Code
#   2. Open a terminal: menu Terminal > New Terminal
#   3. Run:  ./dev.ps1
#   4. Answer the 3 questions below
#   5. Three new windows open: backend, dashboard, mobile
# ============================================================
$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=== e-TANOD quick start ===" -ForegroundColor Green
Write-Host "This script starts everything for you. You only need dotnet + node." -ForegroundColor Gray
Write-Host ""

# ---------- Step 0: check tools ----------
Write-Host "[0/4] Checking tools..." -ForegroundColor Cyan
function Need($cmd, $what, $link) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    Write-Host "  MISSING: $what" -ForegroundColor Red
    Write-Host "  Install it here: $link" -ForegroundColor Yellow
    Write-Host "  Then close + reopen VS Code and run ./dev.ps1 again." -ForegroundColor Yellow
    exit 1
  }
  Write-Host "  OK: $what" -ForegroundColor Green
}
Need "dotnet" ".NET SDK 8" "https://dotnet.microsoft.com/download"
Need "node" "Node.js 22+" "https://nodejs.org"
Need "npm" "npm (comes with Node)" "https://nodejs.org"
Write-Host ""

# ---------- Step 1: database secret ----------
Write-Host "[1/4] Database connection" -ForegroundColor Cyan
Write-Host "  Where to find it: Supabase dashboard > your project > Connect >" -ForegroundColor Gray
Write-Host "  ORMs > Prisma > copy the DIRECT_URL line (port 5432, NOT 6543)." -ForegroundColor Gray
Write-Host "  Convert it to this shape:" -ForegroundColor Gray
Write-Host '  Host=...pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.xxxxx;Password=...;SSL Mode=Require;Trust Server Certificate=true;' -ForegroundColor DarkGray
Write-Host ""
if ([string]::IsNullOrWhiteSpace($env:SUPABASE_DB_URL)) {
  Write-Host "  Paste SUPABASE_DB_URL below (visible so paste works). Nothing is saved to git." -ForegroundColor Yellow
  $env:SUPABASE_DB_URL = (Read-Host "  SUPABASE_DB_URL").Trim().Trim('"')
}
if ([string]::IsNullOrWhiteSpace($env:SUPABASE_DB_URL)) {
  Write-Host "  Empty: will use saved 'dotnet user-secrets' value in backend-api (if you ran user-secrets set)." -ForegroundColor Yellow
  Write-Host "  If the API later says set SUPABASE_DB_URL, save it or re-run and paste." -ForegroundColor Yellow
  $skipDbCheck = $true
}
if (-not $skipDbCheck) {
  if ($env:SUPABASE_DB_URL -notlike "*Host=*" -or $env:SUPABASE_DB_URL -like "*YOUR-PASSWORD*" -or $env:SUPABASE_DB_URL -like "*PASTE*") {
    Write-Host "  That does not look like a real URL (needs Host= and your real password)." -ForegroundColor Red
    Write-Host "  Run ./dev.ps1 again and paste carefully." -ForegroundColor Yellow
    exit 1
  }
  # Quick network check (port open?).
  try {
    $m = [regex]::Match($env:SUPABASE_DB_URL, "Host=([^;]+).*?Port=(\d+)", "IgnoreCase")
    if ($m.Success) {
      $t = Test-NetConnection -ComputerName $m.Groups[1].Value -Port $m.Groups[2].Value -WarningAction SilentlyContinue
      if (-not $t.TcpTestSucceeded) {
        Write-Host "  WARNING: cannot reach $($m.Groups[1].Value):$($m.Groups[2].Value)." -ForegroundColor Yellow
        Write-Host "  School/office WiFi often blocks port 5432 - try a phone hotspot." -ForegroundColor Yellow
      } else { Write-Host "  OK: database port reachable." -ForegroundColor Green }
    }
  } catch { Write-Host "  (Skipped network check.)" -ForegroundColor DarkGray }
}
Write-Host ""

# ---------- Step 2: admin token secret ----------
Write-Host "[2/4] Admin login key" -ForegroundColor Cyan
Write-Host "  This signs admin dashboard logins. Everyone testing together must use the SAME key." -ForegroundColor Gray
Write-Host "  Ask your group owner for it, or press Enter for a random one (you will be logged out next run)." -ForegroundColor Gray
if ([string]::IsNullOrWhiteSpace($env:Admin__TokenSecret)) {
  $t = Read-Host "  Admin__TokenSecret (Enter = use saved user-secret if set, else random for now)"
  if ([string]::IsNullOrWhiteSpace($t)) {
    Write-Host "  Leaving unset: backend uses 'dotnet user-secrets' value if you saved one," -ForegroundColor Yellow
    Write-Host "  otherwise sessions reset when the API restarts." -ForegroundColor Yellow
  } else { $env:Admin__TokenSecret = $t }
}
Write-Host "  OK." -ForegroundColor Green
Write-Host ""

# ---------- Step 3: where will you open the mobile app? ----------
Write-Host "[3/4] Where will you open the resident app?" -ForegroundColor Cyan
$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
  Select-Object -ExpandProperty IPAddress -Unique
Write-Host "  [1] Same PC web browser (press W in expo) - easiest" -ForegroundColor Gray
Write-Host "  [2] Physical phone / BlueStacks with Expo Go - needs your PC WiFi IP" -ForegroundColor Gray
Write-Host "  [3] Android Studio emulator - special address 10.0.2.2" -ForegroundColor Gray
if ($ips) { Write-Host ("  Your PC WiFi IP(s): " + ($ips -join ", ")) -ForegroundColor DarkGray }
$choice = Read-Host "  Pick 1, 2, or 3 (Enter = 1)"
$expoUrl = "http://localhost:5123"
if ($choice -eq "2") {
  $pick = if ($ips -and $ips.Count -eq 1) { $ips[0] } else { Read-Host "  Type your PC WiFi IP (example 192.168.1.6)" }
  if ([string]::IsNullOrWhiteSpace($pick)) { Write-Host "  IP required for phones. Run ./dev.ps1 again." -ForegroundColor Red; exit 1 }
  $expoUrl = "http://${pick}:5123"
  Write-Host "  Phone + PC must be on the SAME WiFi." -ForegroundColor Yellow
  Write-Host "  First test on the phone browser: $expoUrl/api/health (must say ok)." -ForegroundColor Yellow
} elseif ($choice -eq "3") { $expoUrl = "http://10.0.2.2:5123" }
Write-Host "  Mobile app will use: $expoUrl" -ForegroundColor Green
Write-Host ""

# ---------- Step 4: start everything ----------
Write-Host "[4/4] Starting 3 windows (backend, dashboard, mobile)..." -ForegroundColor Cyan
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$q = { param($x) $x.Replace("'", "''") }

$beParts = @("`$host.ui.RawUI.WindowTitle='e-TANOD backend'")
# Only forward secrets explicitly pasted now; otherwise the backend falls back
# to per-PC 'dotnet user-secrets' values (nothing is inherited as empty).
if (-not [string]::IsNullOrWhiteSpace($env:SUPABASE_DB_URL)) { $beParts += "`$env:SUPABASE_DB_URL='$(& $q $env:SUPABASE_DB_URL)'" }
if (-not [string]::IsNullOrWhiteSpace($env:Admin__TokenSecret)) { $beParts += "`$env:Admin__TokenSecret='$(& $q $env:Admin__TokenSecret)'" }
$beParts += "dotnet run --project '$root\backend-api\backend-api.csproj' --urls http://0.0.0.0:5123"
$be = $beParts -join "; "
Start-Process powershell -ArgumentList "-NoExit", "-Command", $be

$dash = "`$host.ui.RawUI.WindowTitle='e-TANOD dashboard'; cd '$root\admin-dashboard'; if (-not (Test-Path node_modules)) { Write-Host 'First run: installing dashboard packages...'; npm ci }; `$env:NEXT_PUBLIC_API_URL='http://localhost:5123'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $dash

$mob = "`$host.ui.RawUI.WindowTitle='e-TANOD mobile'; cd '$root\mobile-app'; if (-not (Test-Path node_modules)) { Write-Host 'First run: installing mobile packages...'; npm ci }; `$env:EXPO_PUBLIC_API_URL='$(& $q $expoUrl)'; npm start"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $mob

Write-Host ""
Write-Host "Done! What to open:" -ForegroundColor Green
Write-Host "  Backend test page : http://localhost:5123/swagger (try GET /api/health, /api/households)" -ForegroundColor Gray
Write-Host "  Admin dashboard   : http://localhost:3000/login" -ForegroundColor Gray
Write-Host "  Resident app      : scan the QR in the mobile window (or press W for web)" -ForegroundColor Gray
Write-Host ""
Write-Host "First time? Admin has no password yet: run 'python database/tools/make_admin_update.py'," -ForegroundColor Yellow
Write-Host "then paste its UPDATE line into Supabase SQL Editor (change = 1 to = true if needed)." -ForegroundColor Yellow
Write-Host "Residents cannot log in until they register in the app (seed accounts are placeholders)." -ForegroundColor Yellow
Write-Host ""
Write-Host "If the app says it cannot reach the server, you picked the wrong option in [3/4]." -ForegroundColor Yellow
Write-Host "Close the mobile window and run ./dev.ps1 again with the right pick." -ForegroundColor Yellow
