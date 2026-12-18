import type { CommissionCritereItem, CritereCle } from "./types"

export interface ScoringInput {
  boursier?: boolean
  distanceKm?: number
  handicap?: boolean
  niveau?: string
}

// Distance routière approximative depuis Yaoundé (km), pour estimer l'éloignement
// du foyer familial à partir de l'adresse déclarée.
const villesKm: Record<string, number> = {
  yaoundé: 5, yaounde: 5, mbalmayo: 50, obala: 45, bafia: 120, ebolowa: 160, sangmélima: 170,
  sangmelima: 170, edéa: 180, edea: 180, kribi: 280, douala: 240, bertoua: 340, bafoussam: 290,
  dschang: 330, nkongsamba: 370, limbe: 310, limbé: 310, buea: 300, kumba: 370, bamenda: 370,
  foumban: 360, ngaoundéré: 850, ngaoundere: 850, garoua: 1100, maroua: 1300, kousseri: 1500,
}

export function estimerDistance(...textes: (string | undefined)[]): { km: number; ville: string } {
  const t = textes.filter(Boolean).join(" ").toLowerCase()
  for (const [ville, km] of Object.entries(villesKm)) {
    if (t.includes(ville)) return { km, ville: ville.charAt(0).toUpperCase() + ville.slice(1) }
  }
  return { km: 0, ville: "" }
}

function cleDe(c: CommissionCritereItem): CritereCle | undefined {
  if (c.cle) return c.cle
  const n = c.critere.toLowerCase()
  if (n.includes("bours")) return "boursier"
  if (n.includes("distance")) return "distance"
  if (n.includes("année") || n.includes("niveau")) return "annee"
  if (n.includes("social")) return "social"
  if (n.includes("académique")) return "academique"
}

/** Score sur 100 : moyenne pondérée des critères actifs, ramenée au total des poids actifs. */
export function calculateDynamicScore(d: ScoringInput, criteres: CommissionCritereItem[]): number {
  let total = 0
  let poids = 0
  for (const c of criteres) {
    if (!c.actif || c.poids <= 0) continue
    let s = 50
    switch (cleDe(c)) {
      case "boursier":
        s = d.boursier ? 100 : 15
        break
      case "distance":
        s = Math.min(100, Math.max(5, Math.round(((d.distanceKm ?? 0) / 400) * 100)))
        break
      case "annee":
        s = /1/.test(d.niveau ?? "") ? 100 : /2/.test(d.niveau ?? "") ? 70 : 50
        break
      case "social":
        s = d.handicap ? 100 : d.boursier ? 65 : 35
        break
    }
    total += s * c.poids
    poids += c.poids
  }
  return poids === 0 ? 0 : Math.round(total / poids)
}
