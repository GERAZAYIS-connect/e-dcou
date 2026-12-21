import { describe, expect, it } from "vitest"
import { calculateDynamicScore, estimerDistance } from "./scoring"
import type { CommissionCritereItem } from "./types"

const critere = (cle: CommissionCritereItem["cle"], poids: number, actif = true): CommissionCritereItem => ({
  id: cle ?? "x",
  cle,
  critere: cle ?? "x",
  poids,
  actif,
})

describe("scoring", () => {
  it("estime la distance depuis la ville déclarée", () => {
    expect(estimerDistance("Douala").km).toBe(240)
    expect(estimerDistance("inconnue").km).toBe(0)
  })

  it("pondère les critères actifs et ignore les inactifs", () => {
    const criteres = [critere("boursier", 3), critere("distance", 1), critere("social", 2, false)]
    // boursier = 100 (poids 3), distance 400 km = 100 (poids 1) → 100.
    expect(calculateDynamicScore({ boursier: true, distanceKm: 400 }, criteres)).toBe(100)
    // sans boursier : 15 (poids 3) + 100 (poids 1) = 145 / 4 ≈ 36.
    expect(calculateDynamicScore({ boursier: false, distanceKm: 400 }, criteres)).toBe(36)
  })

  it("retourne 0 sans critère actif", () => {
    expect(calculateDynamicScore({ boursier: true }, [critere("boursier", 0)])).toBe(0)
  })
})
