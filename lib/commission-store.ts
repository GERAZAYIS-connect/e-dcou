"use client"

import { createResource, downloadText, mutate } from "./client/api"
import type { CommissionCritereItem, CommissionMembreItem, CommissionState, SessionStatut } from "./types"

export type {
  CommissionVote,
  CommissionDossierItem,
  CommissionMembreItem,
  CommissionCritereItem,
  CommissionSessionItem,
  AuditLogItem,
  CommissionState,
} from "./types"
export { calculateDynamicScore } from "./scoring"

const sessionVide = {
  id: "",
  titre: "Aucune session",
  date: "—",
  heure: "—",
  statut: "Programmée" as SessionStatut,
  dossiersPrevus: 0,
  dossiersTraites: 0,
  retenus: 0,
  refuses: 0,
  membresPresents: 0,
  membresTotaux: 0,
  quorum: false,
}

const resource = createResource<CommissionState>("/commission", {
  activeSessionId: "",
  sessions: [],
  dossiers: [],
  membres: [],
  criteres: [],
  auditLogs: [],
})

export function useCommissionStore() {
  const { data: state, loaded: isLoaded } = resource.use()

  // Vote électronique : le serveur identifie le membre par son compte connecté et remplace son vote précédent.
  const castVote = (
    dossierNumero: string,
    vote: { decision: "Retenu" | "Refusé"; note: number; commentaire?: string },
  ) => mutate<CommissionState>("/commission/votes", "POST", { dossier: dossierNumero, ...vote })

  const toggleMemberPresence = (memberId: string, presence: CommissionMembreItem["presence"]) =>
    mutate<CommissionState>(`/commission/membres/${memberId}`, "PATCH", { presence })

  // Les scores de tous les dossiers sont recalculés côté serveur.
  const updateCriteriaWeights = (criteres: CommissionCritereItem[]) =>
    mutate<CommissionState>("/commission/criteres", "PUT", { criteres })

  const switchSession = (sessionId: string) =>
    mutate<CommissionState>(`/commission/sessions/${sessionId}`, "PATCH", { active: true })

  const setSessionStatus = (sessionId: string, statut: SessionStatut) =>
    mutate<CommissionState>(`/commission/sessions/${sessionId}`, "PATCH", { statut })

  const activeSession = state.sessions.find((s) => s.id === state.activeSessionId) || state.sessions[0] || sessionVide

  const exportCommissionPV = () => {
    const presents = state.membres.filter((m) => m.presence === "Présent")
    const headers = [
      "Numero_Dossier", "Nom_Etudiant", "Matricule", "Faculte", "Boursier", "Distance",
      "Score_Sur_100", "Statut_Commission", "Votes_Retenu", "Votes_Refuse", "Chambre",
    ]
    const rows = state.dossiers.map((d) =>
      [
        d.numero, d.nom, d.matricule, d.faculte, d.boursier ? "Oui" : "Non", d.distance, String(d.note), d.statut,
        String(d.votes.filter((v) => v.decision === "Retenu").length),
        String(d.votes.filter((v) => v.decision === "Refusé").length),
        d.chambreProposee || "En attente",
      ]
        .map((v) => `"${v}"`)
        .join(","),
    )
    const meta = [
      "# RÉPUBLIQUE DU CAMEROUN - UNIVERSITÉ DE YAOUNDÉ I",
      "# DIRECTION DU CENTRE DES OEUVRES UNIVERSITAIRES (DCOU)",
      "# PROCES-VERBAL DE LA COMMISSION D'ATTRIBUTION DES LOGEMENTS",
      `# Session: ${activeSession.titre}`,
      `# Date: ${activeSession.date} | Heure: ${activeSession.heure}`,
      `# Quorum: ${activeSession.quorum ? "ATTEINT" : "NON ATTEINT"} (${presents.length}/${state.membres.length} membres présents)`,
      `# Membres signataires: ${presents.map((m) => `${m.nom} (${m.role})`).join(" ; ")}`,
      `# Total dossiers délibérés: ${state.dossiers.length}`,
    ]
    downloadText(
      `PV_Commission_DCOU_${state.activeSessionId}.csv`,
      "﻿" + [...meta, headers.join(","), ...rows].join("\n"),
    )
  }

  const count = (s: string) => state.dossiers.filter((d) => d.statut === s).length
  const stats = {
    total: state.dossiers.length,
    aExaminer: count("À examiner"),
    enDeliberation: count("En délibération"),
    retenus: count("Retenu"),
    refuses: count("Refusé"),
    sessionTitre: activeSession.titre,
    quorum: activeSession.quorum,
    membresPresents: activeSession.membresPresents,
  }

  return {
    ...state,
    isLoaded,
    activeSession,
    stats,
    castVote,
    toggleMemberPresence,
    updateCriteriaWeights,
    switchSession,
    setSessionStatus,
    exportCommissionPV,
  }
}
