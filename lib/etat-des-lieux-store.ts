"use client"

import { createResource, mutate } from "./client/api"
import type { EtatDesLieuxItem, EtatElementNiveau, EtatsDesLieuxData } from "./types"

const resource = createResource<EtatsDesLieuxData>("/etats-des-lieux", { items: [], candidats: [] })

export function useEtatsDesLieuxStore() {
  const { data, loaded } = resource.use()
  const enregistrer = (body: {
    dossier: string
    type: "Entrée" | "Sortie"
    elements: { cle: string; label: string; etat: EtatElementNiveau; commentaire?: string }[]
    observations?: string
    compteurEau?: string
    compteurElectricite?: string
    cautionRetention?: number
  }) => mutate<EtatDesLieuxItem>("/etats-des-lieux", "POST", body)
  const signer = (id: string, action: "signer" | "contester", motif?: string) =>
    mutate<EtatDesLieuxItem>(`/etats-des-lieux/${id}`, "PATCH", { action, motif })
  return { ...data, isLoaded: loaded, enregistrer, signer }
}
