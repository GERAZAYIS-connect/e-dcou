import type { Db } from "./db"
import { fail } from "./http"

// Limitation de débit persistante : l'état vit dans SQLite, pas dans la mémoire
// du processus. Elle survit donc aux redémarrages et se partage entre instances
// qui utilisent la même base.

export function limiter(d: Db, cle: string, max: number, fenetreMs: number) {
  const maintenant = Date.now()
  d.tx(() => {
    d.run("DELETE FROM rate_limits WHERE derniere < ?", maintenant - 24 * 60 * 60 * 1000)
    const row = d.get<{ tentatives: number; premiere: number }>("SELECT tentatives, premiere FROM rate_limits WHERE cle = ?", cle)
    if (!row || maintenant - row.premiere > fenetreMs) {
      d.run(
        "INSERT INTO rate_limits (cle, tentatives, premiere, derniere) VALUES (?, 1, ?, ?) ON CONFLICT(cle) DO UPDATE SET tentatives = 1, premiere = excluded.premiere, derniere = excluded.derniere",
        cle, maintenant, maintenant,
      )
      return
    }
    if (row.tentatives >= max) fail(429, "Trop de tentatives. Réessayez dans quelques minutes.")
    d.run("UPDATE rate_limits SET tentatives = tentatives + 1, derniere = ? WHERE cle = ?", maintenant, cle)
  })
}

export function reinitialiserLimite(d: Db, cle: string) {
  d.run("DELETE FROM rate_limits WHERE cle = ?", cle)
}
