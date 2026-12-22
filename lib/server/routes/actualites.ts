// Actualités du site et des cités : publication publique et gestion par les responsables.

import { audit, fail, oneOf, optStr, perimetre, route, str, type Ctx } from "../http"
import { ACCES, ACTUALITE_CATEGORIES, type ActualiteItem, type ActualitesGestion } from "../../types"

const SELECT = `SELECT a.*, u.prenom AS auteur_prenom, u.nom AS auteur_nom
  FROM actualites a LEFT JOIN users u ON u.id = a.auteur_id`

function toActualite(r: Record<string, any>): ActualiteItem {
  return {
    id: String(r.id), titre: r.titre, resume: r.resume, contenu: r.contenu, categorie: r.categorie,
    batiment: r.batiment ?? undefined,
    auteur: [r.auteur_prenom, r.auteur_nom].filter(Boolean).join(" ") || "DCOU",
    publie: !!r.publie, datePublication: r.date_publication,
  }
}

route("GET", "/actualites", "public", (c) => {
  const actualites = c.db.all(`${SELECT} WHERE a.publie = 1 ORDER BY a.date_publication DESC, a.id DESC LIMIT 50`).map(toActualite)
  const activites = c.db.all(
    `SELECT titre, categorie, cite, date, heure, description FROM activites
     WHERE date >= date('now') ORDER BY date, heure LIMIT 20`,
  )
  return { actualites, activites }
})

route("GET", "/actualites/gestion", ACCES.actualites, (c): ActualitesGestion => ({
  items: c.db.all(`${SELECT} ORDER BY a.date_publication DESC, a.id DESC`).map(toActualite),
  batiments: c.db.all("SELECT code, nom FROM batiments ORDER BY code"),
}))

function champs(c: Ctx, existant?: Record<string, any>) {
  const titre = existant ? optStr(c.body.titre, 160) ?? existant.titre : str(c.body.titre, "Titre", 160)
  const resume = existant ? optStr(c.body.resume, 300) ?? existant.resume : str(c.body.resume, "Résumé", 300)
  const contenu = existant ? optStr(c.body.contenu, 5000) ?? existant.contenu : str(c.body.contenu, "Contenu", 5000)
  const categorie = oneOf(c.body.categorie ?? existant?.categorie, ACTUALITE_CATEGORIES, "Catégorie")
  let batiment = c.body.batiment === undefined ? existant?.batiment ?? null : optStr(c.body.batiment, 2)?.toUpperCase() ?? null
  if (batiment && !c.db.get("SELECT 1 FROM batiments WHERE code = ?", batiment)) fail(400, "Bâtiment introuvable.")
  if (c.user.role === "CONCIERGE") {
    const mien = perimetre(c)
    if (batiment && batiment !== mien) fail(403, "Vous ne pouvez publier que pour votre bâtiment.")
    batiment = mien
  }
  const publie = c.body.publie === undefined ? existant?.publie ?? 1 : c.body.publie ? 1 : 0
  return { titre, resume, contenu, categorie, batiment, publie }
}

route("POST", "/actualites", ACCES.actualites, (c) => {
  const x = champs(c)
  const id = Number(
    c.db.run(
      "INSERT INTO actualites (titre, resume, contenu, categorie, batiment, auteur_id, publie) VALUES (?, ?, ?, ?, ?, ?, ?)",
      x.titre, x.resume, x.contenu, x.categorie, x.batiment, c.user.id, x.publie,
    ).lastInsertRowid,
  )
  audit(c, "Actualité publiée", `${x.titre}${x.batiment ? ` · Bâtiment ${x.batiment}` : ""}`)
  return toActualite(c.db.get(`${SELECT} WHERE a.id = ?`, id)!)
})

route("PATCH", "/actualites/:id", ACCES.actualites, (c) => {
  const existant = c.db.get("SELECT * FROM actualites WHERE id = ?", Number(c.params.id))
  if (!existant) fail(404, "Actualité introuvable.")
  if (c.user.role === "CONCIERGE" && existant.batiment !== perimetre(c))
    fail(403, "Cette actualité n'est pas dans votre bâtiment.")
  const x = champs(c, existant)
  c.db.run(
    "UPDATE actualites SET titre = ?, resume = ?, contenu = ?, categorie = ?, batiment = ?, publie = ?, updated_at = datetime('now') WHERE id = ?",
    x.titre, x.resume, x.contenu, x.categorie, x.batiment, x.publie, existant.id,
  )
  audit(c, "Actualité modifiée", x.titre)
  return toActualite(c.db.get(`${SELECT} WHERE a.id = ?`, existant.id)!)
})

route("DELETE", "/actualites/:id", ["ADMIN", "GESTIONNAIRE"], (c) => {
  const existant = c.db.get("SELECT * FROM actualites WHERE id = ?", Number(c.params.id))
  if (!existant) fail(404, "Actualité introuvable.")
  c.db.run("DELETE FROM actualites WHERE id = ?", existant.id)
  audit(c, "Actualité supprimée", existant.titre)
  return { ok: true }
})
