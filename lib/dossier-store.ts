"use client"

import { createResource, downloadText, mutate } from "./client/api"
import { encodeCsv } from "./client/csv"
import { creerI18n, type Locale } from "./i18n"
import type { DossierChambre, DossierPiece, DossierRecord, PieceStatut } from "./types"

export type { DossierRecord } from "./types"

const resource = createResource<DossierRecord[]>("/dossiers", [])

/**
 * Dossiers visibles par l'utilisateur connecté : tous pour le personnel DCOU,
 * uniquement les siens (le plus récent en premier) pour un étudiant.
 */
export function useDossiersStore() {
  const { data: dossiers, loaded: isLoaded, error } = resource.use()
  const path = (numero: string) => `/dossiers/${encodeURIComponent(numero)}`

  const addDossier = (dossierData: Partial<DossierRecord>) => mutate<DossierRecord>("/dossiers", "POST", dossierData)

  const updateStatus = (numero: string, statut: DossierRecord["statut"], reason?: string) =>
    mutate<DossierRecord>(path(numero), "PATCH", { statut, reason })

  const assignRoom = (numero: string, chambre: Pick<DossierChambre, "numero">) =>
    mutate<DossierRecord>(`${path(numero)}/attribuer`, "POST", { chambre: chambre.numero })

  /** Attribue une chambre à tous les dossiers retenus qui n'en ont pas encore. */
  const attribuerAuto = () => mutate<{ attribues: number; enAttente: number }>("/dossiers/attribution-auto", "POST")

  const addNote = (numero: string, note: string) => mutate<DossierRecord>(path(numero), "PATCH", { note })

  const updatePieceStatus = (numero: string, nom: string, statut: PieceStatut) =>
    mutate<DossierRecord>(`${path(numero)}/pieces`, "PATCH", { nom, statut })

  const addPiece = (numero: string, piece: DossierPiece) =>
    mutate<DossierRecord>(`${path(numero)}/pieces`, "POST", piece)

  const deposerRecours = (numero: string, motif: string) =>
    mutate<DossierRecord>(`${path(numero)}/recours`, "POST", { motif })

  const traiterRecours = (numero: string, statut: "Accepté" | "Rejeté", reponse: string) =>
    mutate<DossierRecord>(`${path(numero)}/recours`, "PATCH", { statut, reponse })

  return {
    dossiers,
    isLoaded,
    error,
    addDossier,
    updateStatus,
    assignRoom,
    attribuerAuto,
    addNote,
    updatePieceStatus,
    addPiece,
    deposerRecours,
    traiterRecours,
  }
}

// Export dossiers to CSV download
export function exportDossiersToCsv(dossiers: DossierRecord[], locale: Locale = "fr") {
  const { t } = creerI18n(locale)
  const headers = [
    t("N° Dossier", "Application Number"), t("Nom complet", "Full Name"), t("Matricule", "Student ID"),
    t("Cité", "Residence"), t("Type Chambre", "Room Type"), t("Date Dépôt", "Submission Date"),
    t("Statut", "Status"), t("Chambre Attribuée", "Assigned Room"),
  ]
  const rows = dossiers.map((d) =>
    [d.numero, `${d.nom} ${d.prenom ?? ""}`.trim(), d.matricule, d.cite, d.typeChambre, d.date, d.statut, d.chambre?.numero ?? "Aucune"],
  )
  downloadText(
    `registre_dossiers_dcou_${new Date().toISOString().slice(0, 10)}.csv`,
    "\ufeff" + encodeCsv([headers, ...rows], { separator: ";" }),
  )
}
