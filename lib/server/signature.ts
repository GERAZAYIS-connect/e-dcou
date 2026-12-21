import crypto from "node:crypto"
import type { Db } from "./db"

// Signature HMAC-SHA256 des documents officiels (reçus, procès-verbaux).
// Le secret vient de l'environnement en production ; à défaut, il est généré
// une fois et conservé dans la base pour que les documents restent vérifiables.

const CLE_SECRET = "document_secret"

function secret(d: Db): Buffer {
  const env = process.env.DCOU_DOCUMENT_SECRET ?? process.env.PAYMENT_WEBHOOK_SECRET
  if (env) return crypto.createHash("sha256").update(env).digest()
  let row = d.get<{ value: string }>("SELECT value FROM settings WHERE key = ?", CLE_SECRET)
  if (!row) {
    const value = crypto.randomBytes(32).toString("hex")
    d.run("INSERT INTO settings (key, value) VALUES (?, ?)", CLE_SECRET, value)
    row = { value }
  }
  return Buffer.from(row.value, "hex")
}

export function signerPayload(d: Db, payload: string): string {
  return crypto.createHmac("sha256", secret(d)).update(payload).digest("hex")
}

export function signatureValide(d: Db, payload: string, signature: string): boolean {
  const attendue = Buffer.from(signerPayload(d, payload), "hex")
  const fournie = Buffer.from(signature, "hex")
  return fournie.length === attendue.length && crypto.timingSafeEqual(fournie, attendue)
}

export interface DocumentSigne {
  code: string
  type: "RECU" | "PV"
  reference: string
  payload: string
  signature: string
  created_at: string
}

/** Enregistre une signature une seule fois : un contenu modifié produit un nouveau code. */
export function enregistrerDocument(d: Db, doc: { code: string; type: DocumentSigne["type"]; reference: string; payload: string }): DocumentSigne {
  const signature = signerPayload(d, doc.payload)
  d.run(
    "INSERT OR IGNORE INTO documents_signes (code, type, reference, payload, signature) VALUES (?, ?, ?, ?, ?)",
    doc.code, doc.type, doc.reference, doc.payload, signature,
  )
  return d.get<DocumentSigne>("SELECT * FROM documents_signes WHERE code = ?", doc.code)!
}

export function documentParCode(d: Db, code: string): DocumentSigne | undefined {
  return d.get<DocumentSigne>("SELECT * FROM documents_signes WHERE upper(code) = ?", code.trim().toUpperCase())
}

export interface RecuSignable {
  code: string
  recu: string
  ref: string
  dossier: string
  nom: string
  prenom?: string | null
  matricule: string
  montant: number
  moyen: string
  chambre?: string | null
  created_at: string
  statut: string
}

/** Contenu canonique du reçu : toute modification d'un champ invalide la vérification. */
export function recuPayload(p: RecuSignable): string {
  return JSON.stringify({
    type: "RECU",
    code: p.code,
    recu: p.recu,
    ref: p.ref,
    dossier: p.dossier,
    beneficiaire: `${p.prenom ?? ""} ${p.nom}`.trim(),
    matricule: p.matricule,
    montant: p.montant,
    moyen: p.moyen,
    chambre: p.chambre ?? null,
    date: p.created_at,
    statut: p.statut,
  })
}

/** Signe (ou retrouve la signature de) un reçu confirmé. */
export function signerRecu(d: Db, p: RecuSignable): DocumentSigne {
  return enregistrerDocument(d, { code: p.code, type: "RECU", reference: p.ref, payload: recuPayload(p) })
}
