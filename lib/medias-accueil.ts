export const MAX_IMAGE_SOURCE = 3 * 1024 * 1024
export const MAX_IMAGE_PUBLIEE = 225 * 1024

export interface MediaAccueil {
  id: string
  cite: string | null
  largeur: number
  hauteur: number
}

export interface VueSuperadmin {
  chiffres: { etudiants: number; dossiers: number; chambres: number; batiments: number; paiementsConfirmes: number; signalementsOuverts: number }
  cites: string[]
  medias: MediaAccueil[]
  journal: { id: number; publication: 0 | 1; emplacement: string; date: string }[]
}

export function urlMediaAccueil(id: string) {
  return `/api/medias-accueil/${id}`
}
