/** Âge d'accès à la cité, configurable par l'administration. */
export const AGE_MIN_DEFAUT = 16
export const AGE_MAX_DEFAUT = 30

/** Lit une date de naissance ISO (`YYYY-MM-DD`) ou française (`JJ/MM/AAAA`). */
export function parseDateNaissance(value: string): { y: number; m: number; d: number } | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  const fr = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim())
  const y = Number(iso?.[1] ?? fr?.[3])
  const m = Number(iso?.[2] ?? fr?.[2])
  const d = Number(iso?.[3] ?? fr?.[1])
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return { y, m, d }
}

/** Âge révolu à la date du jour (`YYYY-MM-DD`). */
export function ageRevolu(dateNaissance: string, aujourdhui: string): number | null {
  const nais = parseDateNaissance(dateNaissance)
  const jour = parseDateNaissance(aujourdhui)
  if (!nais || !jour) return null
  let age = jour.y - nais.y
  if (jour.m < nais.m || (jour.m === nais.m && jour.d < nais.d)) age -= 1
  return age
}

export function ageDansLimites(age: number, ageMin: number, ageMax: number): boolean {
  return age >= ageMin && age <= ageMax
}

export function messageLimiteAge(ageMin: number, ageMax: number): string {
  return `L'accès à la cité universitaire est réservé aux étudiants âgés de ${ageMin} à ${ageMax} ans.`
}
