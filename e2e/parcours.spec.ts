import { expect, test, type Page } from "@playwright/test"

async function connecter(page: Page, identifiant: string, motDePasse = "dcou2025") {
  await page.goto("/connexion")
  await page.getByLabel("Matricule ou adresse email").fill(identifiant)
  await page.getByLabel("Mot de passe").fill(motDePasse)
  await page.locator("form").getByRole("button", { name: "Se connecter" }).click()
}

async function sansDebordement(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
}

test("accueil mobile : la 3D n'est chargée qu'à l'approche du viewport", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto("/")
  await expect(page.locator("#campus canvas")).toHaveCount(0)
  await page.locator("#campus").scrollIntoViewIfNeeded()
  await expect(page.locator("#campus canvas").first()).toBeVisible({ timeout: 20_000 })
})

test("connexion administrateur et tableau de bord", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await expect(page.getByRole("heading", { name: "Tableau de bord DCOU", level: 1 })).toBeVisible()
})

test("320 px : accueil, connexion et vérification sans débordement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  for (const chemin of ["/", "/connexion", "/verification"]) {
    await page.goto(chemin)
    expect(await sansDebordement(page), `débordement sur ${chemin}`).toBe(true)
  }
})

test("espace étudiant à 360 px sans débordement", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await connecter(page, "21A0457UY1")
  await expect(page).toHaveURL(/\/etudiant/)
  expect(await sansDebordement(page), "débordement de l'espace étudiant").toBe(true)
})

test("3D mobile : le registre des chambres rend un canevas à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/chambres")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.locator("canvas").first()).toBeVisible()
  expect(await sansDebordement(page), "débordement du registre").toBe(true)
})

test("un bâtiment créé hors catalogue apparaît dans la maquette 3D", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  const creation = await page.request.post("/api/batiments", {
    data: { code: "Z", cite: "Ancienne Cité Universitaire", type: "Commune", niveaux: 1, chambresParNiveau: 1 },
  })
  expect([200, 409]).toContain(creation.status())
  await page.goto("/dcou/chambres")
  await expect(page.getByRole("button", { name: /^Z ·/ })).toBeVisible()
})

test("vie de la cité : page DCOU accessible à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/vie-cite")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByText("Planifier le nettoyage du week-end")).toBeVisible()
  expect(await sansDebordement(page), "débordement de la vie des cités").toBe(true)
})

test("vie de la cité : page étudiante accessible à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await connecter(page, "21A0457UY1")
  await expect(page).toHaveURL(/\/etudiant/)
  await page.goto("/etudiant/vie-cite")
  await expect(page.getByRole("heading", { name: "Vie de la cité", level: 1 })).toBeVisible()
  await expect(page.getByText("Plannings de nettoyage")).toBeVisible()
  expect(await sansDebordement(page), "débordement de la vie de la cité étudiante").toBe(true)
})

test("les actions de commission et de renouvellement s'ouvrent en popup", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)

  await page.goto("/dcou/commission")
  await page.getByRole("button", { name: "Délibérer" }).first().click()
  await expect(page.getByRole("heading", { name: "Délibération du dossier" })).toBeVisible()
  await page.getByLabel("Fermer").click()

  await page.goto("/dcou/renouvellements")
  await page.getByRole("button", { name: /Valider le renouvellement|Refuser le renouvellement|Libérer la chambre/ }).first().click()
  await expect(page.getByRole("heading", { name: /renouvellement|Libérer la chambre/ })).toBeVisible()
})

test("équipe & accès séparé et paramètres en onglets", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/equipe")
  await expect(page.getByRole("heading", { name: "Membres du personnel" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Inviter" })).toBeVisible()

  await page.goto("/dcou/parametres")
  await page.getByRole("button", { name: "Audit", exact: true }).click()
  await expect(page.getByText("Journal d'audit")).toBeVisible()
  await page.getByRole("button", { name: "Cités & bâtiments", exact: true }).click()
  await expect(page.getByText("Cités et bâtiments")).toBeVisible()
})

test("actualités : publication responsable puis affichage public", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/actualites")
  await page.getByRole("button", { name: "Nouvelle actualité" }).click()
  const titre = `Info test ${Date.now()}`
  await page.getByLabel("Titre").fill(titre)
  await page.getByLabel("Résumé").fill("Résumé de test")
  await page.getByLabel("Contenu").fill("Contenu de test")
  await page.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText(titre)).toBeVisible()
  await page.goto("/actualites")
  await expect(page.getByText(titre)).toBeVisible()
})

test("historique : consultation en lecture seule", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/historique")
  await expect(page.getByRole("heading", { name: "Historique des campagnes", level: 1 })).toBeVisible()
  await expect(page.getByText("Lecture seule", { exact: true })).toBeVisible()
})

test("pilotage P1 : les huit volets se chargent", async ({ page }) => {  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/pilotage")
  await expect(page.getByRole("heading", { name: "Pilotage administratif", level: 1 })).toBeVisible()
  await expect(page.getByText("Taux d'occupation")).toBeVisible()

  await page.getByRole("button", { name: "Rapports", exact: true }).click()
  await expect(page.getByRole("button", { name: "CSV / Excel" })).toBeVisible()

  await page.getByRole("button", { name: "Grand livre", exact: true }).click()
  await page.getByPlaceholder("Numéro de dossier (DCOU-2026-…)").fill("DCOU-2026-04901")
  await page.getByRole("button", { name: "Charger" }).click()
  await expect(page.getByText("Total dû")).toBeVisible()

  await page.getByRole("button", { name: "Clés", exact: true }).click()
  await page.getByRole("button", { name: "Remettre une clé" }).click()
  await expect(page.getByRole("heading", { name: "Remettre une clé" })).toBeVisible()
  await page.getByLabel("Fermer").click()

  await page.getByRole("button", { name: "Maintenance SLA", exact: true }).click()
  await expect(page.getByRole("button", { name: "Gérer" }).first()).toBeVisible()

  await page.getByRole("button", { name: "Communication", exact: true }).click()
  await expect(page.getByRole("button", { name: "Nouveau modèle" })).toBeVisible()

  await page.getByRole("button", { name: "Sécurité", exact: true }).click()
  await expect(page.getByText("Matrice des permissions")).toBeVisible()

  await page.getByRole("button", { name: "Audit", exact: true }).click()
  await expect(page.getByRole("button", { name: "Filtrer" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Exporter CSV" })).toBeVisible()
})

test("P2 : les services admin et étudiant se chargent", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await page.goto("/dcou/p2")
  await expect(page.getByRole("heading", { name: "Services P2", level: 1 })).toBeVisible()
  await expect(page.getByRole("button", { name: "Déposer un document" })).toBeVisible()
  for (const [onglet, texte] of [
    ["Front desk", "Nouvelle entrée"],
    ["Attente & choix", "Tirer la loterie"],
    ["Actifs", "Ajouter un actif"],
    ["PWA", "Application mobile / hors ligne"],
  ] as const) {
    await page.getByRole("button", { name: onglet, exact: true }).click()
    await expect(page.getByText(texte).first()).toBeVisible()
  }

  await page.goto("/connexion")
  await page.getByLabel("Matricule ou adresse email").fill("21A0457UY1")
  await page.getByLabel("Mot de passe").fill("dcou2025")
  await page.locator("form").getByRole("button", { name: "Se connecter" }).click()
  await expect(page).toHaveURL(/\/etudiant/)
  await page.goto("/etudiant/services")
  await expect(page.getByRole("heading", { name: "Services & vie résidentielle", level: 1 })).toBeVisible()
  await expect(page.getByText("Documents").first()).toBeVisible()
})
