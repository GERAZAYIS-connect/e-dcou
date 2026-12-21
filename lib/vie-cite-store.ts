"use client"

import { createResource, mutate } from "./client/api"
import type { AnnonceCiteItem, MandatItem, MandatRole, NettoyagePlanningItem, VieCiteData } from "./types"

const initial: VieCiteData = {
  mesMandats: [], mandats: [], plannings: [], annonces: [], residents: [], batiments: [],
  peutNommer: false, peutGerer: false, niveaux: 0,
}

const resource = createResource<VieCiteData>("/vie-cite", initial)

export function useVieCiteStore() {
  const { data, loaded } = resource.use()
  const nommer = (body: { userId: number; role: MandatRole; batiment?: string; niveau?: number }) =>
    mutate<MandatItem>("/vie-cite/mandats", "POST", body)
  const revoquer = (id: string) => mutate("/vie-cite/mandats/" + id, "PATCH", { actif: false })
  const planifier = (body: { batiment?: string; date: string; zone?: string; participants?: number[] }) =>
    mutate<NettoyagePlanningItem>("/vie-cite/plannings", "POST", body)
  const changerPlanning = (id: string, statut: string, notes?: string) =>
    mutate<NettoyagePlanningItem>(`/vie-cite/plannings/${id}`, "PATCH", { statut, notes })
  const repondre = (id: string, statut: string, justification?: string) =>
    mutate(`/vie-cite/participants/${id}`, "PATCH", { statut, justification })
  const annoncer = (body: { batiment?: string; niveau?: number; titre: string; message: string }) =>
    mutate<AnnonceCiteItem>("/vie-cite/annonces", "POST", body)
  return { ...data, isLoaded: loaded, nommer, revoquer, planifier, changerPlanning, repondre, annoncer }
}
