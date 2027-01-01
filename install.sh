#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# KelolaKerja — Auto Install Script (Linux / macOS)
# Mendukung setup Domain, Reverse Proxy Nginx, SSL Let's Encrypt & Auto-Renewal.
# Versi bersih tanpa data simulasi hardcoded (login default -> Ringkasan).
#
# Penggunaan:
#   ./install.sh                                      # Cek prasyarat, .env, npm install, build
#   ./install.sh --dev                                # Setelah install, jalankan dev server
#   ./install.sh --start                              # Setelah install & build, jalankan production
#   ./install.sh --domain app.contoh.id --email admin@contoh.id
#                                                     # Install + Nginx + SSL HTTPS + Auto-Renewal + systemd
#   ./install.sh --domain app.contoh.id --www --email admin@contoh.id
#                                                     # Sertakan subdomain www.app.contoh.id
#   ./install.sh --with-lint                          # Jalankan pengecekan TypeScript (npm run lint)
#   ./install.sh --skip-build                         # Lewati tahap npm run build
#   ./install.sh --help                               # Tampilkan bantuan
# ==============================================================================

MODE="install"
WITH_LINT=false
SKIP_BUILD=false
MIN_NODE_MAJOR=20

DOMAIN=""
EMAIL=""
INCLUDE_WWW=false
SETUP_SERVICE="auto" # auto | yes | no
PORT_OVERRIDE=""
SERVICE_NAME="kelolakerja"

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

Opsi Umum:
  --dev                Jalankan server development (npm run dev) setelah instalasi
  --start              Jalankan server production setelah instalasi dan build
  --with-lint          Jalankan pengecekan tipe TypeScript (npm run lint)
  --skip-build         Lewati tahap npm run build
  --port <PORT>        Port internal aplikasi Node.js (default: 3000)
  -h, --help           Tampilkan pesan bantuan ini

Opsi Domain & SSL Auto-Renewal (Khusus Linux VPS dengan Nginx + Let's Encrypt):
  --domain <DOMAIN>    Nama domain aplikasi (contoh: hris.perusahaan.co.id)
  --email <EMAIL>      Email untuk registrasi & notifikasi SSL Let's Encrypt
  --www                Sertakan alias www.<DOMAIN> pada Nginx dan sertifikat SSL
  --service            Pasang & aktifkan service systemd agar aplikasi jalan 24/7
  --no-service         Jangan membuat/mengaktifkan service systemd

Contoh Deploy Production dengan Domain & SSL Otomatis:
  ./install.sh --domain hris.perusahaan.co.id --email admin@perusahaan.co.id
  ./install.sh --domain perusahaan.co.id --www --email admin@perusahaan.co.id --port 3000
EOF
}

require_value() {
  local opt="$1"
  local val="${2:-}"
  if [ -z "$val" ] || [[ "$val" == -* ]]; then
    error "Opsi $opt memerlukan nilai."
    exit 1
  fi
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dev)        MODE="dev" ;;
    --start)      MODE="start" ;;
    --with-lint)  WITH_LINT=true ;;
    --skip-build) SKIP_BUILD=true ;;
    --www)        INCLUDE_WWW=true ;;
    --service)    SETUP_SERVICE="yes" ;;
    --no-service) SETUP_SERVICE="no" ;;
    --domain)
      require_value "$1" "${2:-}"
      DOMAIN="$2"
      shift
      ;;
    --domain=*)
      DOMAIN="${1#*=}"
      ;;
    --email)
      require_value "$1" "${2:-}"
      EMAIL="$2"
      shift
      ;;
    --email=*)
      EMAIL="${1#*=}"
      ;;
    --port)
      require_value "$1" "${2:-}"
      PORT_OVERRIDE="$2"
      shift
      ;;
    --port=*)
      PORT_OVERRIDE="${1#*=}"
      ;;
    -h|--help)
      print_help
      exit 0
      ;;
    *)
      error "Opsi tidak dikenal: $1"
      print_help
      exit 1
      ;;
  esac
  shift
done

# Helper menjalankan perintah dengan hak root (sudo jika bukan root)
run_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    error "Perintah ini memerlukan hak akses root atau sudo: $*"
    exit 1
  fi
}

# Validasi format domain (mencegah karakter berbahaya / injeksi konfigurasi Nginx)
validate_domain() {
  local d="$1"
  local re='^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$'
  [[ "$d" =~ $re ]]
}

validate_email() {
  local e="$1"
  local re='^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$'
  [[ "$e" =~ $re ]]
}

# Perbarui atau tambahkan key=value di file .env tanpa menimpa variabel lain
upsert_env() {
  local key="$1"
  local value="$2"
  local file=".env"
  if [ ! -f "$file" ]; then
    touch "$file"
  fi
  if grep -q "^${key}=" "$file"; then
    local tmp
    tmp="$(mktemp)"
    awk -v k="$key" -v v="$value" '
      BEGIN { FS = OFS = "=" }
      $1 == k { print k, v; next }
      { print }
    ' "$file" > "$tmp"
    mv "$tmp" "$file"
  else
    printf '\n%s=%s\n' "$key" "$value" >> "$file"
  fi
}

# Normalisasi input domain (hapus skema http/https dan trailing slash jika user memasukkannya)
if [ -n "$DOMAIN" ]; then
  DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]' | sed -E 's#^https?://##; s#/.*$##; s/:[0-9]+$//; s/^[[:space:]]+//; s/[[:space:]]+$//')"
  if ! validate_domain "$DOMAIN"; then
    error "Format domain tidak valid: '$DOMAIN'. Contoh yang benar: hris.perusahaan.co.id"
    exit 1
  fi
  if [ "$MODE" = "dev" ]; then
    error "Opsi --domain tidak dapat digabung dengan --dev. Gunakan mode production."
    exit 1
  fi
  if [ "$(uname -s)" != "Linux" ]; then
    error "Konfigurasi otomatis Nginx + SSL Certbot hanya didukung di server Linux."
    exit 1
  fi
  if [ -z "$EMAIL" ]; then
    if [ -t 0 ]; then
      read -r -p "Masukkan email untuk SSL Let's Encrypt ($DOMAIN): " EMAIL
    fi
  fi
  if [ -z "$EMAIL" ] || ! validate_email "$EMAIL"; then
    error "Email Let's Encrypt wajib diisi dengan format valid (--email admin@domain.com)."
    exit 1
  fi
  if [ "$SETUP_SERVICE" = "auto" ]; then
    SETUP_SERVICE="yes"
  fi
else
  if [ "$SETUP_SERVICE" = "auto" ]; then
    SETUP_SERVICE="no"
  fi
fi

# Validasi port internal
PORT_NUM="${PORT_OVERRIDE:-${PORT:-3000}}"
if ! [[ "$PORT_NUM" =~ ^[0-9]+$ ]] || [ "$PORT_NUM" -lt 1 ] || [ "$PORT_NUM" -gt 65535 ]; then
  error "Port tidak valid: '$PORT_NUM'. Gunakan angka antara 1 dan 65535."
  exit 1
fi

# Pastikan berjalan dari root proyek (lokasi script ini)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

printf "\n%b================================================%b\n" "$C_BLUE" "$C_RESET"
printf "%b  KelolaKerja — Instalasi Otomatis%b\n" "$C_BLUE" "$C_RESET"
if [ -n "$DOMAIN" ]; then
  printf "%b  Domain & SSL : https://%s%b\n" "$C_BLUE" "$DOMAIN" "$C_RESET"
fi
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
    touch .env
    warn "File .env.example tidak ditemukan; membuat file .env kosong."
  fi
else
  info "File .env sudah ada (tidak ditimpa)."
fi

# Simpan PORT & APP_URL jika dikonfigurasi
if [ -n "$PORT_OVERRIDE" ]; then
  upsert_env "PORT" "$PORT_NUM"
fi
if [ -n "$DOMAIN" ]; then
  upsert_env "PORT" "$PORT_NUM"
  upsert_env "APP_URL" "https://${DOMAIN}"
  success "Menyimpan APP_URL=https://${DOMAIN} dan PORT=${PORT_NUM} ke .env."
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

# 7. Pasang & aktifkan service systemd (opsional / otomatis saat --domain)
setup_systemd_service() {
  if ! command -v systemctl >/dev/null 2>&1 || [ ! -d /run/systemd/system ]; then
    warn "systemd tidak terdeteksi; melewati pembuatan service ${SERVICE_NAME}.service."
    return 0
  fi

  local run_user="${SUDO_USER:-$(id -un)}"
  local node_bin
  node_bin="$(command -v node)"
  local tsx_bin="${SCRIPT_DIR}/node_modules/.bin/tsx"
  local exec_cmd=""

  if [ -x "$tsx_bin" ]; then
    exec_cmd="${tsx_bin} ${SCRIPT_DIR}/server.ts"
  else
    exec_cmd="${node_bin} ${SCRIPT_DIR}/server.ts"
  fi

  local unit_file="/etc/systemd/system/${SERVICE_NAME}.service"
  info "Menyiapkan service systemd (${unit_file})..."

  run_root tee "$unit_file" >/dev/null <<EOF
[Unit]
Description=KelolaKerja HRIS & Operasional ISP
After=network.target

[Service]
Type=simple
User=${run_user}
WorkingDirectory=${SCRIPT_DIR}
Environment=NODE_ENV=production
Environment=PORT=${PORT_NUM}
EnvironmentFile=-${SCRIPT_DIR}/.env
ExecStart=${exec_cmd}
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

  run_root systemctl daemon-reload
  run_root systemctl enable "${SERVICE_NAME}"
  run_root systemctl restart "${SERVICE_NAME}"
  success "Service ${SERVICE_NAME}.service aktif dan berjalan di 127.0.0.1:${PORT_NUM}."
}

# 8. Install paket Nginx & Certbot sesuai distro Linux
install_nginx_certbot() {
  local need_install=false
  command -v nginx >/dev/null 2>&1 || need_install=true
  command -v certbot >/dev/null 2>&1 || need_install=true

  if [ "$need_install" = false ]; then
    success "Nginx & Certbot sudah terpasang."
    return 0
  fi

  info "Memasang Nginx dan Certbot (Let's Encrypt)..."
  if command -v apt-get >/dev/null 2>&1; then
    run_root apt-get update -y
    run_root apt-get install -y nginx certbot python3-certbot-nginx
  elif command -v dnf >/dev/null 2>&1; then
    run_root dnf install -y nginx certbot python3-certbot-nginx
  elif command -v yum >/dev/null 2>&1; then
    run_root yum install -y nginx certbot python3-certbot-nginx
  else
    error "Package manager tidak didukung (diperlukan apt-get, dnf, atau yum)."
    exit 1
  fi
  success "Nginx & Certbot berhasil dipasang."
}

# 9. Konfigurasi Nginx reverse proxy + SSL Let's Encrypt + Auto-Renewal
setup_domain_and_ssl() {
  install_nginx_certbot

  local server_names="$DOMAIN"
  local -a certbot_domains=(-d "$DOMAIN")
  if [ "$INCLUDE_WWW" = true ] && [[ "$DOMAIN" != www.* ]]; then
    server_names="${DOMAIN} www.${DOMAIN}"
    certbot_domains+=(-d "www.${DOMAIN}")
  fi

  # Tentukan lokasi konfigurasi Nginx (Debian/Ubuntu vs RHEL/CentOS/Rocky)
  local nginx_conf=""
  if [ -d /etc/nginx/sites-available ] && [ -d /etc/nginx/sites-enabled ]; then
    nginx_conf="/etc/nginx/sites-available/${DOMAIN}.conf"
  else
    nginx_conf="/etc/nginx/conf.d/${DOMAIN}.conf"
  fi

  info "Membuat konfigurasi reverse proxy Nginx di ${nginx_conf}..."
  run_root tee "$nginx_conf" >/dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${server_names};

    server_tokens off;
    client_max_body_size 20M;

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        proxy_pass http://127.0.0.1:${PORT_NUM};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
    }
}
EOF

  if [ -d /etc/nginx/sites-available ] && [ -d /etc/nginx/sites-enabled ]; then
    run_root ln -sf "$nginx_conf" "/etc/nginx/sites-enabled/${DOMAIN}.conf"
  fi

  run_root mkdir -p /var/www/html

  # Buka port HTTP/HTTPS jika UFW aktif
  if command -v ufw >/dev/null 2>&1; then
    if run_root ufw status 2>/dev/null | grep -q "Status: active"; then
      info "Membuka akses HTTP/HTTPS (80/443) pada firewall UFW..."
      run_root ufw allow 80/tcp >/dev/null || true
      run_root ufw allow 443/tcp >/dev/null || true
      success "Port 80 & 443 diizinkan di UFW."
    fi
  fi

  run_root nginx -t
  if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ]; then
    run_root systemctl enable nginx
    run_root systemctl reload nginx || run_root systemctl start nginx
  else
    run_root service nginx reload || run_root service nginx start
  fi
  success "Nginx reverse proxy aktif untuk ${server_names}."

  # Minta sertifikat SSL Let's Encrypt & aktifkan redirect HTTPS otomatis
  info "Menerbitkan sertifikat SSL Let's Encrypt untuk ${server_names}..."
  if run_root certbot --nginx "${certbot_domains[@]}" \
    --non-interactive \
    --agree-tos \
    -m "$EMAIL" \
    --redirect; then
    success "Sertifikat SSL HTTPS aktif & redirect HTTP → HTTPS dikonfigurasi."
  else
    error "Gagal menerbitkan sertifikat SSL. Pastikan DNS A record untuk '${server_names}' sudah mengarah ke IP server ini dan port 80 terbuka dari internet."
    exit 1
  fi

  # Pasang deploy hook agar Nginx otomatis reload setiap kali SSL diperpanjang
  local hook_dir="/etc/letsencrypt/renewal-hooks/deploy"
  local hook_file="${hook_dir}/reload-nginx-${SERVICE_NAME}.sh"
  run_root mkdir -p "$hook_dir"
  run_root tee "$hook_file" >/dev/null <<'EOF'
#!/usr/bin/env bash
set -e
nginx -t
if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ]; then
  systemctl reload nginx
else
  service nginx reload
fi
EOF
  run_root chmod 755 "$hook_file"

  # Konfigurasi SSL Auto-Renewal (prioritaskan certbot.timer, fallback ke cron)
  if command -v systemctl >/dev/null 2>&1 && [ -d /run/systemd/system ] && \
    systemctl list-unit-files certbot.timer >/dev/null 2>&1 && \
    systemctl list-unit-files certbot.timer | grep -q "certbot.timer"; then
    run_root systemctl enable --now certbot.timer
    success "SSL auto-renewal aktif melalui systemd timer (certbot.timer)."
  else
    local cron_file="/etc/cron.d/${SERVICE_NAME}-ssl-renew"
    run_root tee "$cron_file" >/dev/null <<EOF
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
0 3,15 * * * root certbot renew --quiet --deploy-hook "${hook_file}"
EOF
    run_root chmod 644 "$cron_file"
    success "SSL auto-renewal aktif melalui cron (${cron_file}, berjalan 2x sehari)."
  fi

  # Uji simulasi auto-renewal
  info "Menguji simulasi perpanjangan SSL otomatis (certbot renew --dry-run)..."
  if run_root certbot renew --dry-run; then
    success "Simulasi SSL auto-renewal berhasil."
  else
    warn "Simulasi SSL auto-renewal gagal atau tertunda. Periksa log: sudo journalctl -u certbot -n 50 atau sudo certbot renew --dry-run."
  fi
}

if [ "$SETUP_SERVICE" = "yes" ]; then
  setup_systemd_service
fi

if [ -n "$DOMAIN" ]; then
  setup_domain_and_ssl
fi

printf "\n%b================================================%b\n" "$C_GREEN" "$C_RESET"
success "Instalasi KelolaKerja selesai!"
printf "%b================================================%b\n\n" "$C_GREEN" "$C_RESET"

# 10. Jalankan sesuai mode
if [ -n "$DOMAIN" ]; then
  cat <<EOF
Ringkasan Deployment Domain & SSL:
  • URL Aplikasi HTTPS        : https://${DOMAIN}
  • Reverse Proxy Nginx       : http://127.0.0.1:${PORT_NUM}
  • Status Auto-Renewal SSL   : Aktif (cek: sudo certbot renew --dry-run)
  • Status Service Aplikasi   : sudo systemctl status ${SERVICE_NAME}
  • Log Service Aplikasi      : sudo journalctl -u ${SERVICE_NAME} -f
  • Edit konfigurasi Telegram : nano .env (TELEGRAM_BOT_TOKEN & TELEGRAM_DEFAULT_CHAT_ID)

Catatan:
  • Setelah mengedit .env, restart service: sudo systemctl restart ${SERVICE_NAME}
  • Aplikasi dimulai dalam kondisi bersih tanpa data simulasi bawaan.
EOF
elif [ "$MODE" = "dev" ]; then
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
  • Deploy dengan Domain+SSL  : ./install.sh --domain hris.domainanda.com --email admin@domainanda.com
  • Edit konfigurasi Telegram : nano .env (TELEGRAM_BOT_TOKEN & TELEGRAM_DEFAULT_CHAT_ID)
  • Buka aplikasi di browser  : http://localhost:${PORT_NUM}

EOF
fi
