import path from "node:path"
import { access } from "node:fs/promises"
import { createWorker, OEM, PSM, type Worker } from "tesseract.js"
import { parseDateNaissance } from "../age"
import type { OcrExtraction } from "../types"

export function extraireChampsOcr(texte: string, confiance: number): OcrExtraction {
  const lignes = texte.slice(0, 15_000).normalize("NFC").split(/\r?\n/).map((ligne) => ligne.trim())
  const champ = (etiquette: RegExp, max = 100) => {
    for (const ligne of lignes) {
      const valeur = etiquette.exec(ligne)?.[1]?.trim().replace(/[\p{Cc}\p{Cf}]/gu, "").slice(0, max)
      if (valeur) return valeur
    }
    return ""
  }
  const lieuEtDate = champ(/^n[ée]e?\s+le\s+(.+)$/iu)
  let date = champ(/^date de naissance\s*[:：-]\s*(.+)$/iu) || lieuEtDate
  date = date.match(/\b\d{2}[/.-]\d{2}[/.-]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b/)?.[0] ?? ""
  if (!/^\d{4}-/.test(date)) date = date.replace(/[.-]/g, "/")
  const nais = parseDateNaissance(date)
  const resultat: OcrExtraction = {
    nom: champ(/^noms?\s*[:：-]\s*(.+)$/iu, 80),
    prenom: champ(/^pr[ée]noms?\s*[:：-]\s*(.+)$/iu, 80),
    dateNaissance: nais ? `${nais.y.toString().padStart(4, "0")}-${String(nais.m).padStart(2, "0")}-${String(nais.d).padStart(2, "0")}` : "",
    lieuNaissance: champ(/^lieu de naissance\s*[:：-]\s*(.+)$/iu, 80) || (lieuEtDate.match(/\s+[àa]\s+(.+)$/iu)?.[1] ?? "").slice(0, 80),
    telephone: champ(/^(?:t[ée]l(?:[ée]phone)?\.?|contact)\s*[:：-]\s*(.+)$/iu, 30),
    email: champ(/^(?:e-?mail|courriel)\s*[:：-]\s*(.+)$/iu, 120),
    matricule: champ(/^matricule\s*[:：-]\s*(.+)$/iu, 20),
    faculte: "", niveau: "", anneeAcademique: "", adresseFamille: "", boursier: false,
    confidence: Math.max(0, Math.min(1, confiance / 100)),
  }
  if (!Number.isFinite(resultat.confidence) || resultat.confidence < 0.55) {
    return { ...resultat, nom: "", prenom: "", dateNaissance: "", lieuNaissance: "", telephone: "", email: "", matricule: "", confidence: 0 }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resultat.email)) resultat.email = ""
  if (!/^[+\d\s().-]{8,30}$/.test(resultat.telephone)) resultat.telephone = ""
  if (!/^[\p{L}\p{M}'’ .-]{2,80}$/u.test(resultat.nom)) resultat.nom = ""
  if (!/^[\p{L}\p{M}'’ .-]{2,80}$/u.test(resultat.prenom)) resultat.prenom = ""
  return resultat
}

export class OcrIndisponible extends Error {}

let occupe = false

async function demarrerMoteur() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- chemin du modèle livré avec l'application
  const { langPath } = require("@tesseract.js-data/fra") as { langPath: string }
  const dossier = path.join(langPath, "..", "4.0.0_best_int")
  await access(path.join(dossier, "fra.traineddata.gz"))
  return createWorker("fra", OEM.LSTM_ONLY, { langPath: dossier, cacheMethod: "none", errorHandler: () => {} })
}

export async function analyserDocument(image: Buffer): Promise<OcrExtraction> {
  if (occupe) throw new OcrIndisponible("Le service OCR traite déjà un document. Réessayez dans quelques secondes.")
  occupe = true
  let timer: ReturnType<typeof setTimeout> | undefined
  let worker: Worker | undefined
  let demarrageEnRetard = false
  let enInitialisation = true
  const moteur = demarrerMoteur().then((w) => {
    enInitialisation = false
    return w
  }, (e) => {
    enInitialisation = false
    throw e
  })
  try {
    const delai = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new OcrIndisponible("L’analyse a pris trop de temps. Reprenez un scan plus net ou complétez le formulaire manuellement.")), 18_000)
    })
    worker = await Promise.race([moteur, delai])
    await Promise.race([worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT }), delai])
    const { data } = await Promise.race([worker.recognize(image), delai])
    return extraireChampsOcr(data.text, data.confidence)
  } catch (e) {
    if (enInitialisation) {
      demarrageEnRetard = true
      void moteur.then((w) => w.terminate()).catch(() => {}).finally(() => { occupe = false })
    }
    if (e instanceof OcrIndisponible) throw e
    throw new OcrIndisponible("Lecture indisponible. Vous pouvez remplir les champs manuellement.")
  } finally {
    clearTimeout(timer)
    if (worker) await worker.terminate().catch(() => {})
    if (!demarrageEnRetard) occupe = false
  }
}
