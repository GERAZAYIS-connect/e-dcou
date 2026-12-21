import crypto from "node:crypto"
import type { Db } from "./db"

// Chiffrement au repos des pièces jointes (AES-256-GCM). Les fichiers déjà
// présents en clair restent lisibles : la lecture ne déchiffre que ce qui porte
// l'en-tête DCOUENC1. En production, fournir DCOU_FILE_ENCRYPTION_KEY ; sinon la
// clé est générée une fois et conservée dans la base (protection moindre contre
// la compromission de la base elle-même).

const MAGIC = Buffer.from("DCOUENC1")
const CLE = "file_encryption_key"

function cle(d: Db): Buffer {
  const env = process.env.DCOU_FILE_ENCRYPTION_KEY
  if (env) return crypto.createHash("sha256").update(env).digest()
  let row = d.get<{ value: string }>("SELECT value FROM settings WHERE key = ?", CLE)
  if (!row) {
    const value = crypto.randomBytes(32).toString("hex")
    d.run("INSERT INTO settings (key, value) VALUES (?, ?)", CLE, value)
    row = { value }
  }
  return Buffer.from(row.value, "hex")
}

export function chiffrerFichier(d: Db, data: Buffer): Buffer {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", cle(d), iv)
  const chiffre = Buffer.concat([cipher.update(data), cipher.final()])
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), chiffre])
}

export function dechiffrerFichier(d: Db, data: Buffer): Buffer {
  if (data.length < MAGIC.length + 28 || !data.subarray(0, MAGIC.length).equals(MAGIC)) return data
  const iv = data.subarray(MAGIC.length, MAGIC.length + 12)
  const tag = data.subarray(MAGIC.length + 12, MAGIC.length + 28)
  const decipher = crypto.createDecipheriv("aes-256-gcm", cle(d), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(data.subarray(MAGIC.length + 28)), decipher.final()])
}
