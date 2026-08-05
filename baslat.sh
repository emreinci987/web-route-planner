#!/bin/bash
# ============================================================
# YolZeka — tek komutla ayağa kaldırma scripti (macOS)
# Kullanım:
#   ./baslat.sh            → bağımlılıkları kurar, dev sunucusunu 5175'te başlatır
#   ./baslat.sh --test     → sunucudan önce unit testleri de koşturur
#   ./baslat.sh --build    → dev yerine production build + preview (4173)
# Durdurmak için: Ctrl+C
# ============================================================
set -euo pipefail

PORT=5175
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$SCRIPT_DIR/app"

renk_yesil='\033[0;32m'; renk_sari='\033[1;33m'; renk_kirmizi='\033[0;31m'; renk_sifirla='\033[0m'
ok()   { echo -e "${renk_yesil}✔ $1${renk_sifirla}"; }
uyari(){ echo -e "${renk_sari}⚠ $1${renk_sifirla}"; }
hata() { echo -e "${renk_kirmizi}✘ $1${renk_sifirla}" >&2; }

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  YolZeka başlatılıyor → http://localhost:$PORT"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# --- 1) Node.js ve npm kontrolü -----------------------------------
if ! command -v node >/dev/null 2>&1; then
  hata "Node.js bulunamadı. Kur: https://nodejs.org (veya: brew install node)"
  exit 1
fi
NODE_MAJOR=$(node -e "console.log(process.versions.node.split('.')[0])")
if [ "$NODE_MAJOR" -lt 20 ]; then
  hata "Node.js 20+ gerekli (Vite 7 için), mevcut: $(node --version)"
  exit 1
fi
ok "Node.js $(node --version) / npm $(npm --version)"

# --- 2) app/ klasörü kontrolü -------------------------------------
if [ ! -f "$APP_DIR/package.json" ]; then
  hata "app/package.json bulunamadı — script repo kökünden mi çalışıyor?"
  exit 1
fi
cd "$APP_DIR"

# --- 3) Bağımlılıklar (gerekiyorsa kur) ---------------------------
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules ]; then
  echo "▶ Bağımlılıklar kuruluyor (npm install)…"
  npm install
  ok "Bağımlılıklar kuruldu"
else
  ok "Bağımlılıklar zaten kurulu (atlandı)"
fi

# --- 4) .env kontrolü (Google API anahtarları) --------------------
if [ -f .env ] && grep -q "VITE_GOOGLE_MAPS_API_KEY=." .env; then
  ok ".env mevcut — gerçek Google Maps/Routes/Places API'leri kullanılacak"
else
  uyari ".env eksik veya API anahtarı boş — uygulama MOCK (sahte veri) modunda çalışacak."
  uyari "Gerçek veri için: GOOGLE-API-KURULUM-REHBERI.md dosyasına bak."
fi

# --- 5) Port kontrolü ----------------------------------------------
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  hata "Port $PORT zaten kullanımda:"
  lsof -nP -iTCP:$PORT -sTCP:LISTEN >&2
  hata "Önce o işlemi durdur (örn: kill \$(lsof -ti :$PORT)) veya Ctrl+C ile kapanmamış olabilir."
  exit 1
fi
ok "Port $PORT boş"

# --- 6) İsteğe bağlı testler ---------------------------------------
if [[ "${1:-}" == "--test" ]]; then
  echo "▶ Unit testler koşuyor…"
  npm run test
  ok "Testler geçti"
fi

# --- 7) Tarayıcıyı arka planda aç ----------------------------------
( sleep 2; open "http://localhost:$PORT" ) >/dev/null 2>&1 &

# --- 8) Sunucuyu başlat --------------------------------------------
if [[ "${1:-}" == "--build" ]]; then
  echo "▶ Production build alınıyor…"
  npm run build
  ok "Build tamam — preview başlıyor (http://localhost:4173)"
  exec npm run preview -- --port 4173 --strictPort
else
  ok "Dev sunucusu başlıyor → http://localhost:$PORT (durdurmak: Ctrl+C)"
  exec npm run dev
fi
