// Fournisseurs externes : Mobile Money, SMS/email, OCR.
//
// Seul le pilote de simulation est fourni. Chaque interface correspond à ce qu'un vrai
// pilote (MTN MoMo Collections, Orange Money WebPay, Africa's Talking, Resend, Cloud Vision…)
// devra implémenter ; le reste de l'application n'a pas à changer.

import crypto from "node:crypto"
import type { OcrExtraction, PaymentMethod, PaymentStatus } from "../types"

export interface PaymentRequest {
  ref: string
  moyen: PaymentMethod
  telephone: string
  montant: number
}

export interface PaymentProvider {
  nom: string
  /** Déclenche la demande de paiement. "En cours" signifie que la confirmation arrivera par webhook. */
  requestToPay(p: PaymentRequest): Promise<{ statut: PaymentStatus; providerRef: string; motif?: string }>
}

const simulation: PaymentProvider = {
  nom: "simulation",
  async requestToPay(p) {
    const providerRef = `SIM-${crypto.randomBytes(6).toString("hex")}`
    // Un versement au guichet doit être contrôlé par l'agent comptable.
    if (p.moyen === "banque") return { statut: "En cours", providerRef }
    // Numéro de test pour reproduire un refus de l'opérateur.
    if (p.telephone.endsWith("0000")) return { statut: "Échoué", providerRef, motif: "Solde insuffisant" }
    return { statut: "Confirmé", providerRef }
  },
}

export const paymentProvider: PaymentProvider = simulation

const WEBHOOK_TOLERANCE_SECONDS = 300

/**
 * Vérifie la signature HMAC-SHA256 d'un webhook de paiement.
 * En-têtes : `x-timestamp` (secondes Unix) et `x-signature` (hexadécimal de HMAC(`timestamp.rawBody`)).
 * Un horodatage de plus de 5 minutes est refusé pour empêcher le rejeu d'une ancienne requête.
 */
export function verifyWebhookSignature(rawBody: string, signature: string | null, timestamp: string | null): boolean {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET
  if (!secret || !signature || !timestamp || !/^\d+$/.test(timestamp)) return false
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > WEBHOOK_TOLERANCE_SECONDS) return false
  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest()
  const given = Buffer.from(signature, "hex")
  return given.length === expected.length && crypto.timingSafeEqual(given, expected)
}

/** Préfixes des opérateurs camerounais (numéros à 9 chiffres commençant par 6). */
export function operateur(telephone: string): PaymentMethod | null {
  const n = telephone.replace(/\D/g, "").replace(/^237/, "")
  if (!/^6\d{8}$/.test(n)) return null
  if (/^6(7|8|5[0-4])/.test(n)) return "mtn"
  if (/^6(9|5[5-9])/.test(n)) return "orange"
  return null
}

export interface Message {
  canal: string
  telephone?: string | null
  email?: string | null
  sujet: string
  message: string
}

/** Envoi SMS / email. La simulation journalise ; la notification reste visible dans l'espace étudiant. */
export function sendMessage(m: Message) {
  if (process.env.NODE_ENV !== "production")
    console.info(`[message:${m.canal}] → ${m.telephone ?? m.email ?? "?"} : ${m.sujet}`)
}

/** Lecture automatique de la fiche d'information. Aucun moteur OCR n'est configuré : retourne null. */
export async function extractFiche(_donnees: Buffer): Promise<OcrExtraction | null> {
  return null
}
