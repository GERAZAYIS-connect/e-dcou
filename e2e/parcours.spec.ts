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

test("accueil : menu demandé et un seul bouton Tableau de bord", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/")
  const nav = page.getByRole("navigation", { name: "Menu principal" })
  for (const label of ["Produit", "Tarifs", "Intégrations", "Blog", "Nouveautés", "Entreprise", "À propos", "Carrières", "Contact", "Sécurité"])
    await expect(nav.getByRole("link", { name: label })).toBeVisible()
  await expect(page.getByRole("link", { name: "Tableau de bord" })).toHaveCount(1)
})

test("connexion administrateur et tableau de bord", async ({ page }) => {
  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou$/)
  await expect(page.getByRole("heading", { name: "Tableau de bord DCOU", level: 1 })).toBeVisible()
})

test("320 px : accueil, informations, connexion et vérification sans débordement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  for (const chemin of ["/", "/informations", "/connexion", "/verification"]) {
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
