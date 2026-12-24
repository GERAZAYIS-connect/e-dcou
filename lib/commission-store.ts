"use client"

import { api, createResource, mutate } from "./client/api"
import { pvPdf } from "./client/pdf"
import type { Locale } from "./i18n"
import type { CommissionCritereItem, CommissionMembreItem, CommissionState, PvDocumentSigne, SessionStatut } from "./types"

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

  const exportCommissionPV = async (locale: Locale = "fr") => {
    const doc = await api<PvDocumentSigne>("/commission/pv")
    await pvPdf(doc.donnees, {
      code: doc.code,
      signature: doc.signature,
      verificationUrl: doc.verificationUrl,
      signeLe: doc.created_at,
    }, locale)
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
