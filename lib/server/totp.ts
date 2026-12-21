import crypto from "node:crypto"

// TOTP (RFC 6238) compatible Google Authenticator / Authy, sans SMS externe.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

function base32Encode(buf: Buffer): string {
  let bits = 0
  let value = 0
  let out = ""
  for (const octet of buf) {
    value = (value << 8) | octet
    bits += 8
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31]
  return out
}

function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, "")
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const c of clean) {
    value = (value << 5) | ALPHABET.indexOf(c)
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export function genererSecretTotp(): string {
  return base32Encode(crypto.randomBytes(20))
}

export function otpauthUrl(secret: string, compte: string, emetteur = "DCOU UY1"): string {
  const label = encodeURIComponent(`${emetteur}:${compte}`)
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(emetteur)}&algorithm=SHA1&digits=6&period=30`
}

export function codeTotp(secret: string, date = Date.now()): string {
  const compteur = Math.floor(date / 30_000)
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(compteur))
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(buf).digest()
  const offset = hmac[hmac.length - 1] & 0x0f
  const code =
    (((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3]) %
    1_000_000
  return String(code).padStart(6, "0")
}

/** Tolère une horloge décalée d'un pas (30 s) dans chaque sens. */
export function verifierTotp(secret: string | null | undefined, code: string, fenetre = 1): boolean {
  if (!secret || !/^\d{6}$/.test(code)) return false
  const fourni = Buffer.from(code)
  for (let i = -fenetre; i <= fenetre; i++) {
    const attendu = Buffer.from(codeTotp(secret, Date.now() + i * 30_000))
    if (attendu.length === fourni.length && crypto.timingSafeEqual(attendu, fourni)) return true
  }
  return false
}
