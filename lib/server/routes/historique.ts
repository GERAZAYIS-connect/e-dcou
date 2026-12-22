// Historique en lecture seule par campagne, pour consulter les anciennes années.

import { optStr, route, type Ctx } from "../http"
import { getParametres } from "../domain"
import { ACCES, type HistoriqueData } from "../../types"

route("GET", "/historique", ACCES.historique, (c: Ctx): HistoriqueData => {
  const courante = getParametres(c.db).campagne.annee
  const connues = c.db
    .all<{ annee: string }>("SELECT DISTINCT annee FROM dossiers WHERE annee IS NOT NULL AND annee <> ''")
    .map((r) => r.annee)
  const annees = [...new Set([courante, ...connues])].sort((a, b) => b.localeCompare(a, "fr"))
  const annee = optStr(c.url.searchParams.get("annee"), 30) ?? courante

  const dossiers = c.db.all(
    `SELECT d.numero, d.nom, d.prenom, d.matricule, d.chambre, d.statut, d.total, d.created_at,
       (SELECT COALESCE(SUM(p.montant), 0) FROM paiements p WHERE p.dossier = d.numero AND p.statut = 'Confirmé') AS paye
     FROM dossiers d WHERE d.annee = ? ORDER BY d.numero`,
    annee,
  )
  const paiements = c.db.get<{ n: number; total: number }>(
    `SELECT COUNT(*) AS n, COALESCE(SUM(p.montant), 0) AS total
     FROM paiements p JOIN dossiers d ON d.numero = p.dossier
     WHERE d.annee = ? AND p.statut = 'Confirmé'`,
    annee,
  )!
  const renouvellements = c.db.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM renouvellements r JOIN dossiers d ON d.numero = r.dossier WHERE d.annee = ?",
    annee,
  )!.n
  const debut = annee.match(/\d{4}/)?.[0]
  const sessions = debut
    ? c.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM commission_sessions WHERE date LIKE ?", `${debut}%`)!.n
    : 0
  const compte: Record<string, number> = {}
  for (const d of dossiers) compte[d.statut] = (compte[d.statut] ?? 0) + 1

  return {
    annees,
    annee,
    statistiques: {
      dossiers: dossiers.length,
      parStatut: Object.entries(compte).map(([label, valeur]) => ({ label, valeur })),
      paiements: paiements.n,
      montantPaye: paiements.total,
      renouvellements,
      sessions,
    },
    dossiers: dossiers.map((d) => ({
      numero: d.numero, etudiant: `${d.prenom} ${d.nom}`.trim(), matricule: d.matricule,
      chambre: d.chambre ?? null, statut: d.statut, total: d.total, paye: d.paye, createdAt: d.created_at,
    })),
  }
})
