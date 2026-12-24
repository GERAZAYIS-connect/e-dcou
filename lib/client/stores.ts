"use client"

import { useEffect } from "react"
import { api, createResource, invalidateAll, mutate } from "./api"
import type {
  ActivitesData,
  ArchiveItem,
  AuditItem,
  CampagneInfo,
  ChambresData,
  DashboardData,
  EquipeMembre,
  InboxItem,
  InfraData,
  NotifCanal,
  NotificationsData,
  Parametres,
  RenouvellementsData,
  RenouvellementStatut,
  Role,
  SessionUser,
  TicketStatut,
} from "../types"

// ── Session ─────────────────────────────────────────────────

const session = createResource<{ user: SessionUser | null }>("/auth/me", { user: null })
interface Reauthentification {
  motDePasseActuel: string
  codeActuel?: string
}
type ModificationsProfil = { nom?: string; prenom?: string; telephone?: string } &
  ({ motDePasse?: never } | ({ motDePasse: string } & Reauthentification))

export function useSession() {
  const { data, loaded } = session.use()
  const enrolementMfaRequis = data.user?.enrolementMfaRequis
  useEffect(() => {
    if (!enrolementMfaRequis) return
    const chemin = window.location.pathname
    if ((chemin === "/dcou" || chemin.startsWith("/dcou/")) && chemin.replace(/\/$/, "") !== "/dcou/parametres")
      window.location.replace("/dcou/parametres")
  }, [enrolementMfaRequis])
  return {
    user: data.user,
    loaded,
    logout: async () => {
      await api("/auth/logout", { method: "POST" })
      window.location.href = "/connexion"
    },
    updateProfil: (p: ModificationsProfil) =>
      mutate<{ user: SessionUser }>("/auth/me", "PATCH", p),
  }
}

export async function login(identifiant: string, motDePasse: string, code?: string) {
  const out = await api<{ user: SessionUser }>("/auth/login", { body: { identifiant, motDePasse, ...(code ? { code } : {}) } })
  await invalidateAll()
  return out.user
}

export function configurer2fa(identite: Reauthentification) {
  return api<{ secret: string; otpauthUrl: string }>("/auth/2fa/setup", { body: identite })
}

export function activer2fa(code: string) {
  return mutate<{ ok: boolean; user: SessionUser }>("/auth/2fa/activer", "POST", { code })
}

export function desactiver2fa(identite: Reauthentification & { codeActuel: string }) {
  return mutate<{ ok: boolean; user: SessionUser }>("/auth/2fa/desactiver", "POST", identite)
}

export async function register(data: {
  nom: string
  prenom: string
  matricule: string
  email: string
  telephone: string
  dateNaissance: string
  motDePasse: string
}) {
  const out = await api<{ user: SessionUser }>("/auth/register", { body: data })
  await invalidateAll()
  return out.user
}

// ── Chambres ────────────────────────────────────────────────

const chambres = createResource<ChambresData>("/chambres", { cites: [], batiments: [], chambres: [] })

export function useChambres(enabled = true) {
  const { data, loaded } = chambres.use(enabled)
  return {
    ...data,
    loaded,
    creer: (c: { batiment: string; bloc: string; numero: string; capacite: number }) =>
      mutate("/chambres", "POST", c),
    modifier: (numero: string, c: { capacite?: number; maintenance?: boolean }) =>
      mutate(`/chambres/${encodeURIComponent(numero)}`, "PATCH", c),
    supprimer: (numero: string) => mutate(`/chambres/${encodeURIComponent(numero)}`, "DELETE"),
    liberer: (dossier: string) => mutate(`/dossiers/${encodeURIComponent(dossier)}/liberer`, "POST"),
    creerBatiment: (b: { code: string; cite: string; type: string; niveaux: number; chambresParNiveau: number }) =>
      mutate("/batiments", "POST", b),
    modifierBatiment: (code: string, b: { cite?: string; type?: string }) => mutate(`/batiments/${code}`, "PATCH", b),
    supprimerBatiment: (code: string) => mutate(`/batiments/${code}`, "DELETE"),
    renommerCite: (ancien: string, nouveau: string) => mutate("/cites", "PATCH", { ancien, nouveau }),
    creerCite: (nom: string) => mutate("/cites", "POST", { nom }),
    supprimerCite: (nom: string) => mutate(`/cites/${encodeURIComponent(nom)}`, "DELETE"),
  }
}

// ── Renouvellements ─────────────────────────────────────────

const renouvellements = createResource<RenouvellementsData>("/renouvellements", {
  periode: "",
  dateLimite: "",
  items: [],
  mien: null,
})

export function useRenouvellements() {
  const { data, loaded } = renouvellements.use()
  return {
    ...data,
    loaded,
    confirmer: (r: { reinscrit: boolean; chambreInchangee: boolean }) =>
      mutate<{ statut: "Validé" | "En attente" }>("/renouvellements", "POST", r),
    decider: async (numero: string, statut: RenouvellementStatut) => {
      const out = await api(`/renouvellements/${numero}`, { method: "PATCH", body: { statut } })
      await renouvellements.refresh()
      return out
    },
    relancer: async () => {
      const out = await api<{ relances: number }>("/renouvellements/relance", { method: "POST" })
      await renouvellements.refresh()
      return out
    },
  }
}

// ── Notifications ───────────────────────────────────────────

const notifications = createResource<NotificationsData>("/notifications", {
  notifications: [],
  triggers: [],
  cibles: [],
})

export function useNotifications() {
  const { data, loaded } = notifications.use()
  return {
    ...data,
    loaded,
    envoyer: (n: { destinataires: string; canal: NotifCanal; sujet: string; message: string }) =>
      mutate<{ envoyes: number }>("/notifications", "POST", n),
    basculer: (id: number, actif: boolean) => mutate(`/notifications/triggers/${id}`, "PATCH", { actif }),
  }
}

const inbox = createResource<InboxItem[]>("/inbox", [])

export function useInbox() {
  const { data, loaded } = inbox.use()
  return {
    items: data,
    loaded,
    nonLues: data.filter((n) => !n.lu).length,
    marquerLues: () => mutate("/inbox", "PATCH"),
  }
}

// ── Activités ───────────────────────────────────────────────

const activites = createResource<ActivitesData>("/activites", { activites: [], associations: [] })

export function useActivites() {
  const { data, loaded } = activites.use()
  return {
    ...data,
    loaded,
    publier: (a: {
      titre: string
      categorie: string
      cite: string
      date: string
      heure: string
      capacite: number
      description: string
    }) => mutate("/activites", "POST", a),
    inscrire: (id: string) => mutate(`/activites/${id}/inscription`, "POST"),
    desinscrire: (id: string) => mutate(`/activites/${id}/inscription`, "DELETE"),
  }
}

// ── Infrastructures & tickets ───────────────────────────────

const infra = createResource<InfraData>("/tickets", { tickets: [], infrastructures: [], planning: [], intervenants: [] })

export function useInfra() {
  const { data, loaded } = infra.use()
  return {
    ...data,
    loaded,
    signaler: (t: {
      titre: string
      description: string
      cite?: string
      infra?: string
      priorite?: string
      photoId?: string
    }) => mutate("/tickets", "POST", t),
    majTicket: (id: string, t: { statut?: TicketStatut; assigneA?: string }) => mutate(`/tickets/${id}`, "PATCH", t),
  }
}

// ── Archives ────────────────────────────────────────────────

const archives = createResource<ArchiveItem[]>("/archives", [])

export function useArchives() {
  const { data, loaded } = archives.use()
  return {
    archives: data,
    loaded,
    verser: async (a: { nom: string; categorie: string; annee: string; file: File }) => {
      const fd = new FormData()
      Object.entries(a).forEach(([k, v]) => fd.append(k, v))
      await api("/archives", { body: fd })
      await invalidateAll()
    },
  }
}

// ── Paramètres, équipe, audit, tableau de bord ──────────────

const parametres = createResource<Parametres | null>("/parametres", null)

export function useParametres(enabled = true) {
  const { data, loaded } = parametres.use(enabled)
  return { parametres: data, loaded, enregistrer: (p: Parametres) => mutate("/parametres", "PUT", p) }
}

const equipe = createResource<EquipeMembre[]>("/equipe", [])

export function useEquipe(enabled = true) {
  const { data, loaded } = equipe.use(enabled)
  return {
    equipe: data,
    loaded,
    inviter: (m: { nom: string; prenom: string; email: string; role: Role; batiment?: string }) =>
      mutate<{ motDePasseProvisoire: string }>("/equipe", "POST", m),
    modifier: (id: number, m: { role?: Role; actif?: boolean; batiment?: string }) => mutate(`/equipe/${id}`, "PATCH", m),
  }
}

const audit = createResource<AuditItem[]>("/audit", [])
export const useAudit = (enabled = true) => audit.use(enabled).data

const dashboard = createResource<DashboardData | null>("/dashboard", null)
export const useDashboard = () => dashboard.use().data

const campagne = createResource<CampagneInfo | null>("/campagne", null)
export const useCampagne = () => campagne.use().data
