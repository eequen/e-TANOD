# ============================================================
# e-TANOD dev runner (LOCAL Postgres) - beginner friendly
# Mock data only. No secrets are saved in the repo.
#
# HOW TO USE (in VS Code):
#   1. Open this folder in VS Code
#   2. Open a terminal: menu Terminal > New Terminal
#   3. Run:  ./dev-local.ps1
#   4. Answer the 4 questions below (DB password, admin account, login key, mobile target)
#   5. Three new windows open: backend, dashboard, mobile
#
# Needs: local PostgreSQL (any version; psql on PATH or in a registered install).
# A fresh/empty database is seeded automatically (001_schema.sql + 002_seed.sql).
# This script forces local DB via ConnectionStrings__Default,
# which overrides any saved Supabase 'dotnet user-secrets'.
# ============================================================
$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=== e-TANOD quick start (LOCAL DB) ===" -ForegroundColor Green
Write-Host "This script starts everything for you. You only need dotnet + node + local Postgres." -ForegroundColor Gray
Write-Host ""

# ---------- Step 0: check tools ----------
Write-Host "[0/4] Checking tools..." -ForegroundColor Cyan
function Need($cmd, $what, $link) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    Write-Host "  MISSING: $what" -ForegroundColor Red
    Write-Host "  Install it here: $link" -ForegroundColor Yellow
    Write-Host "  Then close + reopen VS Code and run ./dev-local.ps1 again." -ForegroundColor Yellow
    exit 1
  }
  Write-Host "  OK: $what" -ForegroundColor Green
}
function Find-Psql {
  $command = Get-Command psql -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandType -eq "Application" } |
    Select-Object -First 1
  if ($command) { return $command.Source }

  $candidates = @(
    Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending |
      ForEach-Object { $_.FullName }
  )
  foreach ($registryRoot in @(
    "HKLM:\SOFTWARE\PostgreSQL\Installations",
    "HKLM:\SOFTWARE\WOW6432Node\PostgreSQL\Installations"
  )) {
    foreach ($installation in (Get-ChildItem $registryRoot -ErrorAction SilentlyContinue)) {
      $baseDirectory = (Get-ItemProperty -LiteralPath $installation.PSPath -Name "Base Directory" -ErrorAction SilentlyContinue)."Base Directory"
      if ($baseDirectory) {
        $candidate = Join-Path $baseDirectory "bin\psql.exe"
        if (Test-Path $candidate) { $candidates += $candidate }
      }
    }
  }
  return ($candidates | Select-Object -First 1)
}
Need "dotnet" ".NET SDK 8" "https://dotnet.microsoft.com/download"
Need "node" "Node.js 22+" "https://nodejs.org"
Need "npm" "npm (comes with Node)" "https://nodejs.org"
Write-Host ""

# ---------- Step 1: local database ----------
Write-Host "[1/4] Local database (PostgreSQL on this PC)" -ForegroundColor Cyan
try {
  $t = Test-NetConnection -ComputerName localhost -Port 5432 -WarningAction SilentlyContinue
  if (-not $t.TcpTestSucceeded) {
    Write-Host "  WARNING: nothing on localhost:5432." -ForegroundColor Yellow
    Write-Host "  Start PostgreSQL: Services > postgresql-x64-18 > Start," -ForegroundColor Yellow
    Write-Host "  or run:  Start-Service postgresql-x64-18" -ForegroundColor Yellow
  } else { Write-Host "  OK: local Postgres port reachable." -ForegroundColor Green }
} catch { Write-Host "  (Skipped port check.)" -ForegroundColor DarkGray }
if ([string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) {
  Write-Host "  Paste your LOCAL postgres password below (the one from the installer)." -ForegroundColor Yellow
  $env:DB_PASSWORD = (Read-Host "  DB_PASSWORD").Trim().Trim('"')
}
if ([string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) {
  Write-Host "  DB_PASSWORD is required for local DB. Run ./dev-local.ps1 again." -ForegroundColor Red
  exit 1
}
$localConn = "Host=localhost;Port=5432;Database=postgres;Username=postgres;Password=$env:DB_PASSWORD"
Write-Host "  OK." -ForegroundColor Green
Write-Host ""

# ---------- Step 1b: schema + demo data (automatic on first run) ----------
Write-Host "[1b/5] Database schema + demo data" -ForegroundColor Cyan
$psql = Find-Psql
if (-not $psql) {
  Write-Host "  psql not found - cannot set up the database automatically." -ForegroundColor Yellow
  Write-Host "  Install PostgreSQL (it adds psql), then run ./dev-local.ps1 again." -ForegroundColor Yellow
} else {
  $env:PGPASSWORD = $env:DB_PASSWORD
  # Query A must never reference a table by name: on a fresh database even a
  # CASE branch with count(*) fails at parse time before short-circuiting.
  $queryA = "SELECT CASE WHEN to_regclass('public.households') IS NULL OR to_regclass('public.members') IS NULL OR to_regclass('public.accounts') IS NULL OR to_regclass('public.casualty_reports') IS NULL THEN 'missing' ELSE 'present' END;"
  $queryB = "SELECT CASE WHEN (SELECT count(*) FROM households) = 0 THEN 'empty' ELSE 'ready' END;"
  $dbState = (& $psql -h localhost -U postgres -d postgres -t -A -v ON_ERROR_STOP=1 -c $queryA | Out-String).Trim()
  if ($LASTEXITCODE -ne 0) {
    Write-Host "  Cannot reach the database - check DB_PASSWORD above, then run ./dev-local.ps1 again." -ForegroundColor Red
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    exit 1
  }
  if ($dbState -eq 'missing') {
    Write-Host "  Fresh database - creating schema..." -ForegroundColor Yellow
    & $psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f (Join-Path $PSScriptRoot 'database\supabase\001_schema.sql')
    if ($LASTEXITCODE -ne 0) {
      Write-Host "  001_schema.sql FAILED - fix the errors above." -ForegroundColor Red
      Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
      exit 1
    }
  }
  # Tables are guaranteed to exist now, so counting is parse-safe.
  $dbState = (& $psql -h localhost -U postgres -d postgres -t -A -v ON_ERROR_STOP=1 -c $queryB | Out-String).Trim()
  if ($LASTEXITCODE -ne 0) {
    Write-Host "  Cannot read the database state - fix DB_PASSWORD and rerun." -ForegroundColor Red
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    exit 1
  }
  if ($dbState -eq 'empty') {
    Write-Host "  Loading demo data (45 households, 24 reports)..." -ForegroundColor Yellow
    & $psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f (Join-Path $PSScriptRoot 'database\supabase\002_seed.sql')
    if ($LASTEXITCODE -ne 0) {
      Write-Host "  002_seed.sql FAILED - fix the errors above." -ForegroundColor Red
      Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
      exit 1
    }
    Write-Host "  OK: database ready with demo data." -ForegroundColor Green
  } else {
    Write-Host "  OK: database already has schema and demo data." -ForegroundColor Green
    # Data seeded from an older repo version (coordinates outside Tabangao
    # Ambulong, or leftover DEMO labels) does not match the current seed.
    # Offer an explicit refresh instead of silently keeping it or wiping it.
    $queryC = "SELECT count(*) FROM households WHERE latitude < 13.70 OR latitude > 13.73 OR address LIKE 'DEMO household%';"
    $outdated = (& $psql -h localhost -U postgres -d postgres -t -A -v ON_ERROR_STOP=1 -c $queryC | Out-String).Trim()
    $outdatedCount = 0
    $null = [int]::TryParse($outdated, [ref]$outdatedCount)
    if ($LASTEXITCODE -eq 0 -and $outdatedCount -gt 0) {
      Write-Host "  Outdated demo data found ($outdatedCount rows with old coordinates or labels)." -ForegroundColor Yellow
      $reseed = Read-Host "  Reload the current demo data? This REPLACES all rows, including accounts and reports created so far (y/N)"
      if ($reseed -eq 'y' -or $reseed -eq 'Y') {
        & $psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f (Join-Path $PSScriptRoot 'database\supabase\002_seed.sql')
        if ($LASTEXITCODE -ne 0) {
          Write-Host "  002_seed.sql FAILED - fix the errors above." -ForegroundColor Red
          Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
          exit 1
        }
        Write-Host "  OK: demo data refreshed to the current version." -ForegroundColor Green
      } else {
        Write-Host "  Keeping your existing data (map positions may be outdated)." -ForegroundColor DarkGray
      }
    }
  }
  # Incremental migrations (idempotent; safe on fresh and existing databases).
  foreach ($migration in '003_broadcast_lifecycle.sql', '004_purok_zones.sql', '005_report_severity_responder.sql', '009_member_safe_status.sql', '010_evacuation_centers.sql', '010_report_submission_idempotency.sql') {
    & $psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f (Join-Path $PSScriptRoot "database\supabase\$migration")
    if ($LASTEXITCODE -ne 0) {
      Write-Host "  $migration FAILED - fix the errors above." -ForegroundColor Red
      Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
      exit 1
    }
  }
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}
Write-Host ""

# ---------- Step 2: local admin account ----------
Write-Host "[2/5] Local admin account (dashboard login)" -ForegroundColor Cyan
Write-Host "  Each PC has its own local DB, so each mate sets their own admin password here." -ForegroundColor Gray
$psql = Find-Psql
if (-not $psql) {
  Write-Host "  psql not found: skipping admin setup." -ForegroundColor Yellow
  Write-Host "  Install PostgreSQL (adds psql) or run python database/tools/make_admin_update.py manually." -ForegroundColor Yellow
} else {
  $env:PGPASSWORD = $env:DB_PASSWORD
  $adminState = & $psql -h localhost -U postgres -d postgres -t -A -c "SELECT username || '|' || password_hash FROM accounts WHERE role='admin' AND account_id=1;" 2>&1
  if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($adminState)) {
    Write-Host "  Cannot read the admin row - seed the DB first, then re-run:" -ForegroundColor Yellow
    Write-Host '  & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -U postgres -d postgres -f database\supabase\001_schema.sql' -ForegroundColor Yellow
    Write-Host '  & "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -U postgres -d postgres -f database\supabase\002_seed.sql' -ForegroundColor Yellow
  } else {
    $doSetup = $false
    if ($adminState -like "*MOCK_HASH_NOT_REAL*") {
      Write-Host "  Admin account still has the placeholder password - set a real one now." -ForegroundColor Yellow
      $doSetup = $true
    } else {
      $ans = Read-Host "  Admin '$($adminState.Split('|')[0])' already has a password. Reset it? (y/N)"
      if ($ans -eq "y" -or $ans -eq "Y") { $doSetup = $true }
    }
    if ($doSetup) {
      $toolPy = Join-Path $PSScriptRoot "database\tools\make_admin_update.py"
      $havePython = $null -ne (Get-Command python -ErrorAction SilentlyContinue)
      if (-not $havePython) {
        Write-Host "  python not found: install Python 3, or run this manually:" -ForegroundColor Yellow
        Write-Host "  python database\tools\make_admin_update.py  (then paste its UPDATE line into psql)" -ForegroundColor Yellow
      } else {
        $officialId = (Read-Host "  Official ID [BRGY-2026-014]").Trim()
        if ([string]::IsNullOrWhiteSpace($officialId)) { $officialId = "BRGY-2026-014" }
        $displayName = (Read-Host "  Display name [Barangay Administrator]").Trim()
        if ([string]::IsNullOrWhiteSpace($displayName)) { $displayName = "Barangay Administrator" }
        $position = (Read-Host "  Position [Barangay Official]").Trim()
        if ([string]::IsNullOrWhiteSpace($position)) { $position = "Barangay Official" }
        $plainPw = $null
        for ($try = 1; $try -le 3 -and [string]::IsNullOrEmpty($plainPw); $try++) {
          $s1 = Read-Host "  New password (min 8 chars, hidden)" -AsSecureString
          $s2 = Read-Host "  Repeat password" -AsSecureString
          $b1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1)
          $b2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2)
          try {
            $p1 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b1)
            $p2 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b2)
            if ($p1.Length -lt 8) { Write-Host "  Password must be at least 8 characters." -ForegroundColor Red }
            elseif ($p1 -cne $p2) { Write-Host "  Passwords do not match." -ForegroundColor Red }
            else { $plainPw = $p1 }
          } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b1)
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b2)
          }
        }
        if ([string]::IsNullOrEmpty($plainPw)) {
          Write-Host "  Skipping admin setup." -ForegroundColor Yellow
        } else {
          # Password lives only in this process env, never on disk or the command line.
          $env:ETANOD_ADMIN_PASSWORD = $plainPw
          $plainPw = $null
          $upd = & python $toolPy --batch --official-id $officialId --display-name $displayName --position $position
          Remove-Item Env:\ETANOD_ADMIN_PASSWORD -ErrorAction SilentlyContinue
          if ($LASTEXITCODE -ne 0 -or $upd -notlike "UPDATE accounts*") {
            Write-Host "  Could not generate the admin UPDATE." -ForegroundColor Red
          } else {
            & $psql -h localhost -U postgres -d postgres -c $upd | Out-Null
            if ($LASTEXITCODE -ne 0) {
              Write-Host "  UPDATE failed - wrong DB_PASSWORD?" -ForegroundColor Red
            } else {
              $check = & $psql -h localhost -U postgres -d postgres -t -A -c "SELECT username FROM accounts WHERE role='admin' AND account_id=1;"
              Write-Host "  Admin login ready: $check" -ForegroundColor Green
            }
          }
        }
      }
    }
  }
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}
Write-Host "  OK." -ForegroundColor Green
Write-Host ""

# ---------- Step 3: admin token secret ----------
Write-Host "[3/5] Admin login key" -ForegroundColor Cyan
Write-Host "  This signs admin dashboard logins. Everyone testing together must use the SAME key." -ForegroundColor Gray
Write-Host "  Ask your group owner for it, or press Enter for a random one (you will be logged out next run)." -ForegroundColor Gray
if ([string]::IsNullOrWhiteSpace($env:Admin__TokenSecret)) {
  $t = Read-Host "  Admin__TokenSecret (Enter = random for now)"
  if ([string]::IsNullOrWhiteSpace($t)) {
    $env:Admin__TokenSecret = "local-dev-" + [guid]::NewGuid().ToString("N").Substring(0, 24)
    Write-Host "  Using random key for this run only." -ForegroundColor Yellow
  } else { $env:Admin__TokenSecret = $t }
}
Write-Host "  OK." -ForegroundColor Green
Write-Host ""

# ---------- Step 4: where will you open the mobile app? ----------
Write-Host "[4/5] Where will you open the resident app?" -ForegroundColor Cyan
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
  if ([string]::IsNullOrWhiteSpace($pick)) { Write-Host "  IP required for phones. Run ./dev-local.ps1 again." -ForegroundColor Red; exit 1 }
  $expoUrl = "http://${pick}:5123"
  Write-Host "  Phone + PC must be on the SAME WiFi." -ForegroundColor Yellow
  Write-Host "  First test on the phone browser: $expoUrl/api/health (must say ok)." -ForegroundColor Yellow
} elseif ($choice -eq "3") { $expoUrl = "http://10.0.2.2:5123" }
Write-Host "  Mobile app will use: $expoUrl" -ForegroundColor Green
Write-Host ""

# ---------- Step 4b: firewall (phones must reach the backend) ----------
Write-Host "[4b/5] Windows Firewall" -ForegroundColor Cyan
$fwRule = Get-NetFirewallRule -DisplayName 'e-TANOD API (5123)' -ErrorAction SilentlyContinue | Select-Object -First 1
$fwCategory = (Get-NetConnectionProfile -ErrorAction SilentlyContinue | Where-Object { $_.IPv4Connectivity -ne 'Disconnected' } | Select-Object -First 1).NetworkCategory
$fwProfileText = if ($fwRule) { $fwRule.Profile.ToString() } else { "" }
$fwOk = $fwRule -and $fwRule.Enabled -eq 'True' -and $fwRule.Direction -eq 'Inbound' -and $fwRule.Action -eq 'Allow' -and (($fwProfileText -eq 'Any') -or ($fwCategory -and $fwProfileText -like "*$fwCategory*"))
if ($fwOk) {
  Write-Host "  OK: port 5123 allowed inbound (profile: $fwProfileText)." -ForegroundColor Green
} else {
  Write-Host "  Phones cannot reach the API through the firewall - fixing now." -ForegroundColor Yellow
  Write-Host "  Approve the Windows permission prompt that appears." -ForegroundColor Yellow
  $fwPs1 = Join-Path $env:TEMP 'etanod-firewall.ps1'
  @'
Remove-NetFirewallRule -DisplayName "e-TANOD API (5123)" -ErrorAction SilentlyContinue
New-NetFirewallRule -DisplayName "e-TANOD API (5123)" -Direction Inbound -Protocol TCP -LocalPort 5123 -Action Allow -Profile Any | Out-Null
'@ | Set-Content -Path $fwPs1 -Encoding UTF8
  try {
    Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $fwPs1 -ErrorAction Stop
    Write-Host "  Firewall rule applied for all network profiles." -ForegroundColor Green
  } catch {
    Write-Host "  Permission declined - phones stay blocked until this runs as administrator:" -ForegroundColor Red
    Write-Host '  New-NetFirewallRule -DisplayName "e-TANOD API (5123)" -Direction Inbound -Protocol TCP -LocalPort 5123 -Action Allow -Profile Any' -ForegroundColor Yellow
  }
}
Write-Host ""

# ---------- Step 5: start everything ----------
Write-Host "[5/5] Starting 3 windows (backend, dashboard, mobile)..." -ForegroundColor Cyan
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$q = { param($x) $x.Replace("'", "''") }

$beParts = @("`$host.ui.RawUI.WindowTitle='e-TANOD backend (local)'")
$beParts += "`$env:ConnectionStrings__Default='$(& $q $localConn)'"
if (-not [string]::IsNullOrWhiteSpace($env:Admin__TokenSecret)) { $beParts += "`$env:Admin__TokenSecret='$(& $q $env:Admin__TokenSecret)'" }
$beParts += "while (`$true) { dotnet run --project '$root\backend-api\backend-api.csproj' --urls http://0.0.0.0:5123; Write-Host ('Backend exited with code ' + `$LASTEXITCODE + ' - restarting in 5s...') -ForegroundColor Red; Start-Sleep -Seconds 5 }"
$be = $beParts -join "; "
Start-Process powershell -ArgumentList "-NoExit", "-Command", $be

$dash = "`$host.ui.RawUI.WindowTitle='e-TANOD dashboard'; cd '$root\admin-dashboard'; if (-not (Test-Path node_modules)) { Write-Host 'First run: installing dashboard packages...'; npm ci }; `$env:NEXT_PUBLIC_API_URL='http://localhost:5123'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $dash

$mob = "`$host.ui.RawUI.WindowTitle='e-TANOD mobile'; cd '$root\mobile-app'; if (-not (Test-Path node_modules)) { Write-Host 'First run: installing mobile packages...'; npm ci }; `$env:EXPO_PUBLIC_API_URL='$(& $q $expoUrl)'; npm start"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $mob

Write-Host ""
Write-Host "Done! What to open:" -ForegroundColor Green
Write-Host "  Backend test page : http://localhost:5123/swagger (try GET /api/health, /api/households)" -ForegroundColor Gray
Write-Host "  Admin dashboard   : http://localhost:3000/login (Official ID from step [2/5])" -ForegroundColor Gray
Write-Host "  Resident app      : scan the QR in the mobile window (or press W for web)" -ForegroundColor Gray
Write-Host ""
Write-Host "Fresh PC: schema + demo data were applied automatically above (needs psql)." -ForegroundColor Yellow
Write-Host "No psql? Install PostgreSQL, then run ./dev-local.ps1 again." -ForegroundColor Yellow
Write-Host ""
Write-Host "If the app says it cannot reach the server, you picked the wrong option in [4/5]." -ForegroundColor Yellow
Write-Host "Close the mobile window and run ./dev-local.ps1 again with the right pick." -ForegroundColor Yellow
