import type { Ctx } from "./http"

/** Journalise une consultation de données personnelles (fichier, dossier, export). */
export function journaliserAcces(c: Ctx, action: string, ressource: string, reference?: string) {
  c.db.run(
    "INSERT INTO acces_donnees (user_id, acteur, action, ressource, reference) VALUES (?, ?, ?, ?, ?)",
    c.user.id, `${c.user.prenom} ${c.user.nom}`.trim(), action, ressource, reference ?? null,
  )
}
