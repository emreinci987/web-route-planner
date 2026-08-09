# ============================================================
# HTG — tek komutla ayağa kaldırma scripti (Windows / PowerShell)
# Kullanim:
#   .\baslat.ps1            -> bagimliliklari kurar, dev sunucusunu 5175'te baslatir
#   .\baslat.ps1 -Test      -> sunucudan once unit testleri de kosturur
#   .\baslat.ps1 -Build     -> dev yerine production build + preview (4173)
#   .\baslat.ps1 -Help      -> bu yardimi gosterir
# Durdurmak icin: Ctrl+C
# ============================================================

[CmdletBinding()]
param(
  [switch]$Test,
  [switch]$Build,
  [switch]$Help
)

# PowerShell тутує set -e davranişi: herhangi bir kritik hatada script durur
$ErrorActionPreference = 'Stop'

$Port = 5175
$ScriptDir = $PSScriptRoot
if (-not $ScriptDir) { $ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
$AppDir = Join-Path $ScriptDir 'app'

function Write-Ok($msg)    { Write-Host "✔ $msg" -ForegroundColor Green }
function Write-Warn2($msg) { Write-Host "⚠ $msg" -ForegroundColor Yellow }
function Write-Err($msg)   { Write-Host "✘ $msg" -ForegroundColor Red }

function Test-PortListening([int]$PortNumber) {
  # Get-NetTCPConnection varsa (Windows 8+ / Server 2012+) onu kullan
  try {
    $conn = Get-NetTCPConnection -LocalPort $PortNumber -State Listen -ErrorAction SilentlyContinue
    if ($conn) { return $true }
  } catch {
    # yetki/erişim sorunlarında netstat'a düş
  }
  # Fallback: netstat
  try {
    $lines = netstat -ano -p TCP 2>$null | Where-Object { $_ -match ":$PortNumber\s+.*LISTENING" }
    return ($lines.Count -gt 0)
  } catch {
    return $false
  }
}

if ($Help) {
  Write-Host "HTG baslatma scripti (PowerShell)"
  Write-Host ""
  Write-Host "Kullanim:"
  Write-Host "  .\baslat.ps1            Dev sunucusu -> http://localhost:$Port"
  Write-Host "  .\baslat.ps1 -Test      Once unit testleri kosturur, sonra baslatir"
  Write-Host "  .\baslat.ps1 -Build     Production build + preview -> http://localhost:4173"
  Write-Host "  .\baslat.ps1 -Help      Bu yardimi gosterir"
  exit 0
}

Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
Write-Host "  HTG baslatiliyor -> http://localhost:$Port"
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# --- 1) Node.js ve npm kontrolü -----------------------------------
$nodeExe = $null
try {
  $nodeExe = (Get-Command node -ErrorAction Stop).Source
} catch {
  Write-Err "Node.js bulunamadi. Kur: https://nodejs.org (LTS surum onerilir)"
  exit 1
}

$nodeVersionRaw = & node -e "console.log(process.versions.node.split('.')[0])"
$nodeMajor = 0
if (-not [int]::TryParse(([string]$nodeVersionRaw).Trim(), [ref]$nodeMajor)) {
  Write-Err "Node.js surumu alinamadi."
  exit 1
}
if ($nodeMajor -lt 20) {
  $cur = & node --version
  Write-Err "Node.js 20+ gerekli (Vite 7 icin). Mevcut: $cur"
  exit 1
}

$npmVersion = & npm --version
Write-Ok ("Node.js {0} / npm {1}" -f (& node --version), $npmVersion)

# --- 2) app/ klasörü kontrolü -------------------------------------
if (-not (Test-Path (Join-Path $AppDir 'package.json'))) {
  Write-Err "app\package.json bulunamadi — script repo kokunden mi calisiyor?"
  exit 1
}
Set-Location $AppDir

# --- 3) Bagimliliklar (gerekiyorsa kur) ---------------------------
$needInstall = $false
$nodeModulesPath = Join-Path $AppDir 'node_modules'
$lockPath = Join-Path $AppDir 'package-lock.json'
if (-not (Test-Path $nodeModulesPath)) {
  $needInstall = $true
} elseif (Test-Path $lockPath) {
  $lockTime = (Get-Item $lockPath).LastWriteTime
  $nmTime = (Get-Item $nodeModulesPath).LastWriteTime
  if ($lockTime -gt $nmTime) { $needInstall = $true }
}

if ($needInstall) {
  Write-Host "▶ Bagimliliklar kuruluyor (npm install)..."
  & npm install
  if ($LASTEXITCODE -ne 0) { Write-Err "npm install basarisiz."; exit 1 }
  Write-Ok "Bagimliliklar kuruldu"
} else {
  Write-Ok "Bagimliliklar zaten kurulu (atlandi)"
}

# --- 4) .env kontrolü (Google API anahtarlari) --------------------
$envPath = Join-Path $AppDir '.env'
$hasKey = $false
if (Test-Path $envPath) {
  $lines = Get-Content $envPath -ErrorAction SilentlyContinue
  foreach ($line in $lines) {
    if ($line -match '^\s*VITE_GOOGLE_MAPS_API_KEY\s*=\s*(.+)$') {
      $val = $matches[1].Trim().Trim('"').Trim("'")
      if ($val -and $val -notmatch '^your_') { $hasKey = $true; break }
    }
  }
}
if ($hasKey) {
  Write-Ok ".env mevcut — gercek Google Maps/Routes/Places API'leri kullanilacak"
} else {
  Write-Warn2 ".env eksik veya API anahtari bos — uygulama MOCK (sahte veri) modunda calisacak."
  Write-Warn2 "Gercek veri icin: README.md -> 'Google API Kurulumu' bolumune bak."
}

# --- 5) Port kontrolü ----------------------------------------------
if (Test-PortListening -PortNumber $Port) {
  Write-Err "Port $Port zaten kullanmda. Onceki sunucuyu kapat veya baska port bosalt."
  Write-Host  "Bulma:    Get-NetTCPConnection -LocalPort $Port"
  Write-Host  "Oldurme:  Get-NetTCPConnection -LocalPort $Port | ForEach-Object { Stop-Process -Id `$_.OwningProcess -Force }"
  exit 1
}
Write-Ok "Port $Port bos"

# --- 6) Istege bagli testler ---------------------------------------
if ($Test) {
  Write-Host "▶ Unit testler kosuyor..."
  & npm run test
  if ($LASTEXITCODE -ne 0) { Write-Err "Testler basarisiz."; exit 1 }
  Write-Ok "Testler gecti"
}

# --- 7) Tarayiciyi arka planda ac ---------------------------------
Start-Process "http://localhost:$Port"

# --- 8) Sunucuyu baslat --------------------------------------------
if ($Build) {
  Write-Host "▶ Production build aliniyor..."
  & npm run build
  if ($LASTEXITCODE -ne 0) { Write-Err "Build basarisiz."; exit 1 }
  Write-Ok "Build tamam — preview basliyor (http://localhost:4173)"
  & npm run preview -- --port 4173 --strictPort
} else {
  Write-Ok "Dev sunucusu basliyor -> http://localhost:$Port (durdurmak: Ctrl+C)"
  & npm run dev
}
