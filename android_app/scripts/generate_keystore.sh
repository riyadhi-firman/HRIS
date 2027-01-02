#!/usr/bin/env bash
set -euo pipefail

# Helper untuk membuat upload keystore produksi KelolaKerja & android/key.properties
# Jalankan dari folder android_app/: bash scripts/generate_keystore.sh

KEYSTORE_PATH="android/app/upload-keystore.jks"
KEY_PROPS_PATH="android/key.properties"
KEY_ALIAS="${KEY_ALIAS:-kelolakerja}"

if [[ -f "$KEYSTORE_PATH" ]]; then
  echo "Keystore sudah ada di $KEYSTORE_PATH — tidak ditimpa."
  exit 0
fi

read -rsp "Password keystore (minimal 6 karakter): " STORE_PASS
echo
read -rsp "Password key (Enter untuk samakan dengan keystore): " KEY_PASS
echo
KEY_PASS="${KEY_PASS:-$STORE_PASS}"

keytool -genkey -v \
  -keystore "$KEYSTORE_PATH" \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias "$KEY_ALIAS" \
  -storepass "$STORE_PASS" \
  -keypass "$KEY_PASS"

cat > "$KEY_PROPS_PATH" <<EOF
storePassword=$STORE_PASS
keyPassword=$KEY_PASS
keyAlias=$KEY_ALIAS
storeFile=upload-keystore.jks
EOF

echo "Selesai! Keystore dibuat di $KEYSTORE_PATH dan konfigurasi di $KEY_PROPS_PATH."
echo "JANGAN commit kedua file tersebut ke Git."
