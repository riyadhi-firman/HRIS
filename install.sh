#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# KelolaKerja — Auto Install Script (Linux / macOS)
# Versi bersih tanpa data simulasi hardcoded (login default -> Ringkasan).
# Penggunaan:
#   ./install.sh                # Cek prasyarat, siapkan .env, npm install, build
#   ./install.sh --dev          # Setelah install, jalankan server development
#   ./install.sh --start        # Setelah install & build, jalankan production
#   ./install.sh --with-lint    # Jalankan pengecekan TypeScript (npm run lint)
#   ./install.sh --skip-build   # Lewati tahap npm run build
#   ./install.sh --help         # Tampilkan bantuan
# ==============================================================================

MODE="install"
WITH_LINT=false
SKIP_BUILD=false
MIN_NODE_MAJOR=20

# Warna output terminal (nonaktif jika bukan TTY)
if [ -t 1 ]; then
  C_RESET='\033[0m'
  C_BLUE='\033[1;34m'
  C_GREEN='\033[1;32m'
  C_YELLOW='\033[1;33m'
  C_RED='\033[1;31m'
else
  C_RESET=''
  C_BLUE=''
  C_GREEN=''
  C_YELLOW=''
  C_RED=''
fi

info()    { printf "%b[INFO]%b %s\n" "$C_BLUE" "$C_RESET" "$1"; }
success() { printf "%b[OK]%b   %s\n" "$C_GREEN" "$C_RESET" "$1"; }
warn()    { printf "%b[WARN]%b %s\n" "$C_YELLOW" "$C_RESET" "$1"; }
error()   { printf "%b[ERR]%b  %s\n" "$C_RED" "$C_RESET" "$1" >&2; }

print_help() {
  cat <<'EOF'
KelolaKerja — Auto Install Script (Linux / macOS)

Penggunaan:
  ./install.sh [opsi]

Opsi:
  --dev          Jalankan server development (npm run dev) setelah instalasi
  --start        Jalankan server production setelah instalasi dan build
  --with-lint    Jalankan pengecekan tipe TypeScript (npm run lint)
  --skip-build   Lewati tahap npm run build
  -h, --help     Tampilkan pesan bantuan ini
EOF
}

for arg in "$@"; do
  case "$arg" in
    --dev)        MODE="dev" ;;
    --start)      MODE="start" ;;
    --with-lint)  WITH_LINT=true ;;
    --skip-build) SKIP_BUILD=true ;;
    -h|--help)    print_help; exit 0 ;;
    *)
      error "Opsi tidak dikenal: $arg"
      print_help
      exit 1
      ;;
  esac
done

# Pastikan berjalan dari root proyek (lokasi script ini)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

printf "\n%b================================================%b\n" "$C_BLUE" "$C_RESET"
printf "%b  KelolaKerja — Instalasi Otomatis%b\n" "$C_BLUE" "$C_RESET"
printf "%b================================================%b\n\n" "$C_BLUE" "$C_RESET"

# 1. Cek package.json
if [ ! -f "package.json" ]; then
  error "File package.json tidak ditemukan di $SCRIPT_DIR."
  exit 1
fi

# 2. Cek Node.js & npm
if ! command -v node >/dev/null 2>&1; then
  error "Node.js belum terpasang. Silakan pasang Node.js v${MIN_NODE_MAJOR}+ dari https://nodejs.org/"
  exit 1
fi

NODE_RAW="$(node -v)"
NODE_MAJOR="$(printf '%s' "$NODE_RAW" | sed 's/^v//' | cut -d. -f1)"
if [ "$NODE_MAJOR" -lt "$MIN_NODE_MAJOR" ]; then
  error "Versi Node.js Anda ($NODE_RAW) terlalu lama. Diperlukan Node.js v${MIN_NODE_MAJOR} atau lebih baru."
  exit 1
fi
success "Node.js terdeteksi: $NODE_RAW"

if ! command -v npm >/dev/null 2>&1; then
  error "npm belum terpasang. Pastikan npm ikut terpasang bersama Node.js."
  exit 1
fi
success "npm terdeteksi: $(npm -v)"

# 3. Siapkan file .env jika belum ada
if [ ! -f ".env" ]; then
  if [ -f ".env.example" ]; then
    cp .env.example .env
    success "File .env dibuat dari .env.example (isi token Telegram jika diperlukan)."
  else
    warn "File .env.example tidak ditemukan; melewati pembuatan .env."
  fi
else
  info "File .env sudah ada (tidak ditimpa)."
fi

# 3b. Hapus lockfile non-npm jika tersisa dari repositori asal
for stale_lock in bun.lock bun.lockb yarn.lock pnpm-lock.yaml; do
  if [ -f "$stale_lock" ]; then
    rm -f "$stale_lock"
    info "Lockfile non-npm ($stale_lock) dihapus agar konsisten menggunakan npm."
  fi
done

# 4. Install dependensi
info "Memasang dependensi npm (mungkin memakan waktu beberapa saat)..."
npm install
success "Dependensi npm berhasil dipasang."

# 5. Opsional: TypeScript lint check
if [ "$WITH_LINT" = true ]; then
  info "Menjalankan pengecekan TypeScript (npm run lint)..."
  npm run lint
  success "Pengecekan TypeScript selesai tanpa error."
fi

# 6. Build produksi
if [ "$SKIP_BUILD" = true ] || [ "$MODE" = "dev" ]; then
  if [ "$MODE" = "dev" ] && [ "$SKIP_BUILD" = false ]; then
    info "Mode --dev dipilih; melewati build produksi agar langsung jalan."
  else
    info "Melewati tahap build produksi (--skip-build)."
  fi
else
  info "Mem-build aplikasi untuk produksi (npm run build)..."
  npm run build
  success "Build produksi selesai di folder dist/."
fi

printf "\n%b================================================%b\n" "$C_GREEN" "$C_RESET"
success "Instalasi KelolaKerja selesai!"
printf "%b================================================%b\n\n" "$C_GREEN" "$C_RESET"

# 7. Jalankan sesuai mode
PORT_NUM="${PORT:-3000}"
if [ "$MODE" = "dev" ]; then
  info "Menjalankan server development di http://localhost:${PORT_NUM} ..."
  exec npm run dev
elif [ "$MODE" = "start" ]; then
  info "Menjalankan server production di http://localhost:${PORT_NUM} ..."
  NODE_ENV=production exec npx tsx server.ts
else
  cat <<EOF
Catatan awal:
  • Aplikasi dimulai dalam kondisi bersih tanpa data simulasi bawaan.
  • Saat pertama kali dibuka, buat akun Admin pertama (login default ke Ringkasan).

Langkah selanjutnya:
  • Jalankan mode development : npm run dev
  • Jalankan mode production  : NODE_ENV=production npx tsx server.ts
  • Edit konfigurasi Telegram : nano .env (TELEGRAM_BOT_TOKEN & TELEGRAM_DEFAULT_CHAT_ID)
  • Buka aplikasi di browser  : http://localhost:${PORT_NUM}

EOF
fi
