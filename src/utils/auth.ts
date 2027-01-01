const PBKDF2_ITERATIONS = 100000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

function sha256Compress(state: Uint32Array, block: Uint8Array, offset: number, w: Uint32Array): void {
  for (let i = 0; i < 16; i += 1) {
    const j = offset + i * 4;
    w[i] =
      ((block[j] << 24) |
        (block[j + 1] << 16) |
        (block[j + 2] << 8) |
        block[j + 3]) >>> 0;
  }
  for (let i = 16; i < 64; i += 1) {
    const s0 =
      ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
      ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
      (w[i - 15] >>> 3);
    const s1 =
      ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
      ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
      (w[i - 2] >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }

  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 64; i += 1) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) >>> 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }

  state[0] = (state[0] + a) >>> 0;
  state[1] = (state[1] + b) >>> 0;
  state[2] = (state[2] + c) >>> 0;
  state[3] = (state[3] + d) >>> 0;
  state[4] = (state[4] + e) >>> 0;
  state[5] = (state[5] + f) >>> 0;
  state[6] = (state[6] + g) >>> 0;
  state[7] = (state[7] + h) >>> 0;
}

function sha256UpdateAndFinalize(
  baseState: Uint32Array,
  prefixBytes: number,
  data: Uint8Array,
  w: Uint32Array,
  outState: Uint32Array,
): void {
  outState.set(baseState);
  let offset = 0;
  while (offset + 64 <= data.length) {
    sha256Compress(outState, data, offset, w);
    offset += 64;
  }
  const rem = data.length - offset;
  const pad = new Uint8Array(rem < 56 ? 64 : 128);
  pad.set(data.subarray(offset), 0);
  pad[rem] = 0x80;
  const bitLen = (prefixBytes + data.length) * 8;
  const high = Math.floor(bitLen / 0x100000000);
  const low = bitLen >>> 0;
  const lenPos = pad.length - 8;
  pad[lenPos] = (high >>> 24) & 0xff;
  pad[lenPos + 1] = (high >>> 16) & 0xff;
  pad[lenPos + 2] = (high >>> 8) & 0xff;
  pad[lenPos + 3] = high & 0xff;
  pad[lenPos + 4] = (low >>> 24) & 0xff;
  pad[lenPos + 5] = (low >>> 16) & 0xff;
  pad[lenPos + 6] = (low >>> 8) & 0xff;
  pad[lenPos + 7] = low & 0xff;
  sha256Compress(outState, pad, 0, w);
  if (pad.length === 128) {
    sha256Compress(outState, pad, 64, w);
  }
}

function sha256Digest(data: Uint8Array, w: Uint32Array): Uint8Array {
  const state = new Uint32Array(8);
  sha256UpdateAndFinalize(SHA256_INIT, 0, data, w, state);
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i += 1) {
    out[i * 4] = (state[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    out[i * 4 + 3] = state[i] & 0xff;
  }
  return out;
}

function pbkdf2HmacSha256Fallback(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  iterations: number,
  keyLenBytes: number,
): Uint8Array {
  const blockSize = 64;
  const hashLen = 32;
  const w = new Uint32Array(64);
  const keyBlock = new Uint8Array(blockSize);
  if (passwordBytes.length > blockSize) {
    keyBlock.set(sha256Digest(passwordBytes, w), 0);
  } else {
    keyBlock.set(passwordBytes, 0);
  }

  const ipad = new Uint8Array(blockSize);
  const opad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i += 1) {
    ipad[i] = keyBlock[i] ^ 0x36;
    opad[i] = keyBlock[i] ^ 0x5c;
  }

  // Precompute SHA-256 state after processing ipad / opad blocks once.
  const ipadState = new Uint32Array(SHA256_INIT);
  sha256Compress(ipadState, ipad, 0, w);
  const opadState = new Uint32Array(SHA256_INIT);
  sha256Compress(opadState, opad, 0, w);

  const dk = new Uint8Array(keyLenBytes);
  const blocks = Math.ceil(keyLenBytes / hashLen);
  const stateBuf = new Uint32Array(8);

  // Single 64-byte padded block buffer for 32-byte message (total length 96 bytes = 768 bits).
  const msgPad = new Uint8Array(64);
  msgPad[32] = 0x80;
  msgPad[62] = 0x03; // 768 >> 8
  msgPad[63] = 0x00;

  const u = new Uint32Array(8);
  const t = new Uint32Array(8);

  for (let blockIdx = 1; blockIdx <= blocks; blockIdx += 1) {
    const saltAndIdx = new Uint8Array(saltBytes.length + 4);
    saltAndIdx.set(saltBytes, 0);
    saltAndIdx[saltBytes.length] = (blockIdx >>> 24) & 0xff;
    saltAndIdx[saltBytes.length + 1] = (blockIdx >>> 16) & 0xff;
    saltAndIdx[saltBytes.length + 2] = (blockIdx >>> 8) & 0xff;
    saltAndIdx[saltBytes.length + 3] = blockIdx & 0xff;

    sha256UpdateAndFinalize(ipadState, 64, saltAndIdx, w, stateBuf);
    for (let i = 0; i < 8; i += 1) {
      msgPad[i * 4] = (stateBuf[i] >>> 24) & 0xff;
      msgPad[i * 4 + 1] = (stateBuf[i] >>> 16) & 0xff;
      msgPad[i * 4 + 2] = (stateBuf[i] >>> 8) & 0xff;
      msgPad[i * 4 + 3] = stateBuf[i] & 0xff;
    }
    stateBuf.set(opadState);
    sha256Compress(stateBuf, msgPad, 0, w);
    u.set(stateBuf);
    t.set(stateBuf);

    for (let iter = 1; iter < iterations; iter += 1) {
      for (let i = 0; i < 8; i += 1) {
        msgPad[i * 4] = (u[i] >>> 24) & 0xff;
        msgPad[i * 4 + 1] = (u[i] >>> 16) & 0xff;
        msgPad[i * 4 + 2] = (u[i] >>> 8) & 0xff;
        msgPad[i * 4 + 3] = u[i] & 0xff;
      }
      stateBuf.set(ipadState);
      sha256Compress(stateBuf, msgPad, 0, w);
      for (let i = 0; i < 8; i += 1) {
        msgPad[i * 4] = (stateBuf[i] >>> 24) & 0xff;
        msgPad[i * 4 + 1] = (stateBuf[i] >>> 16) & 0xff;
        msgPad[i * 4 + 2] = (stateBuf[i] >>> 8) & 0xff;
        msgPad[i * 4 + 3] = stateBuf[i] & 0xff;
      }
      stateBuf.set(opadState);
      sha256Compress(stateBuf, msgPad, 0, w);
      for (let i = 0; i < 8; i += 1) {
        u[i] = stateBuf[i];
        t[i] = (t[i] ^ stateBuf[i]) >>> 0;
      }
    }

    const outOffset = (blockIdx - 1) * hashLen;
    for (let i = 0; i < 8; i += 1) {
      const pos = outOffset + i * 4;
      if (pos < keyLenBytes) dk[pos] = (t[i] >>> 24) & 0xff;
      if (pos + 1 < keyLenBytes) dk[pos + 1] = (t[i] >>> 16) & 0xff;
      if (pos + 2 < keyLenBytes) dk[pos + 2] = (t[i] >>> 8) & 0xff;
      if (pos + 3 < keyLenBytes) dk[pos + 3] = t[i] & 0xff;
    }
  }

  return dk;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(SALT_BYTES);
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Browser tidak mendukung generator acak yang aman.');
  }
  cryptoObj.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);
  const saltBytes = hexToBytes(saltHex);
  const subtle = globalThis.crypto?.subtle;

  // Use native Web Crypto when available (HTTPS / localhost secure contexts).
  if (subtle && typeof subtle.importKey === 'function' && typeof subtle.deriveBits === 'function') {
    const keyMaterial = await subtle.importKey(
      'raw',
      passwordBytes,
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );
    const derivedBits = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      HASH_BITS,
    );
    return bytesToHex(new Uint8Array(derivedBits));
  }

  // Fallback for non-secure HTTP origins (e.g., LAN IP): identical PBKDF2-HMAC-SHA256 output.
  const derived = pbkdf2HmacSha256Fallback(
    passwordBytes,
    saltBytes,
    PBKDF2_ITERATIONS,
    HASH_BITS / 8,
  );
  return bytesToHex(derived);
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  expectedHash: string,
): Promise<boolean> {
  if (!saltHex || !expectedHash) return false;
  const computed = await hashPassword(password, saltHex);
  if (computed.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (!u) return 'Username wajib diisi.';
  if (u.length < 3) return 'Username minimal 3 karakter.';
  if (u.length > 32) return 'Username maksimal 32 karakter.';
  if (!/^[a-z0-9._-]+$/.test(u)) {
    return 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.';
  }
  return null;
}

export function validatePassword(raw: string): string | null {
  if (!raw) return 'Kata sandi wajib diisi.';
  if (raw.length < 6) return 'Kata sandi minimal 6 karakter.';
  if (raw.length > 128) return 'Kata sandi maksimal 128 karakter.';
  return null;
}
