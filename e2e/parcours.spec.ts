import { expect, test, type Page } from "@playwright/test"

async function connecter(page: Page, identifiant: string, motDePasse = "dcou2025") {
  await page.goto("/connexion")
  await page.getByLabel("Matricule ou adresse email").fill(identifiant)
  await page.getByLabel("Mot de passe", { exact: true }).fill(motDePasse)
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

test("activation obligatoire : menu masqué puis retour au tableau de bord", async ({ page }) => {
  let activationRequise = true
  await page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch()
    const { user } = await response.json()
    await route.fulfill({ response, json: { user: user && { ...user, enrolementMfaRequis: activationRequise, deuxFacteurs: !activationRequise } } })
  })
  const secretTest = "JBSWY3DPEHPK3PXP"
  await page.route("**/api/auth/2fa/setup", (route) => route.fulfill({
    json: { secret: secretTest, otpauthUrl: `otpauth://totp/DCOU:e2e?secret=${secretTest}&issuer=DCOU` },
  }))
  await page.route("**/api/auth/2fa/activer", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ code: "123456" })
    activationRequise = false
    const compte = await page.request.get("/api/auth/me")
    const { user } = await compte.json()
    await route.fulfill({ json: { ok: true, user: { ...user, deuxFacteurs: true } } })
  })

  await connecter(page, "d.abena@dcou.uy1.cm")
  await expect(page).toHaveURL(/\/dcou\/parametres$/, { timeout: 20_000 })
  await page.goto("/dcou/paiements")
  await expect(page).toHaveURL(/\/dcou\/parametres$/, { timeout: 20_000 })
  await expect(page.getByRole("heading", { name: "Activez la double authentification" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Navigation DCOU" })).toHaveCount(0)
  await page.getByRole("button", { name: "Configurer", exact: true }).click()
  await page.getByLabel("Mot de passe actuel").fill("dcou2025")
  await page.getByRole("button", { name: "Continuer", exact: true }).click()
  await page.getByLabel("Code de la nouvelle application").fill("123456")
  await page.getByRole("button", { name: "Activer", exact: true }).click()
  await expect(page).toHaveURL(/\/dcou$/, { timeout: 20_000 })
  await expect(page.getByRole("heading", { name: "Tableau de bord DCOU", level: 1 })).toBeVisible()
  await page.getByRole("link", { name: "Paiements", exact: true }).first().click()
  await expect(page).toHaveURL(/\/dcou\/paiements$/)
})

test("l’accueil affiche Mon espace uniquement avec une session active", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  const entete = page.getByRole("banner")
  const monEspace = entete.getByRole("link", { name: "Mon espace", exact: true })
  const connexion = entete.getByRole("link", { name: "Se connecter", exact: true })

  await page.goto("/")
  await expect(monEspace).toHaveCount(0)
  await expect(connexion).toHaveAttribute("href", "/connexion")
  const services = page.getByRole("region", { name: "Vos démarches en ligne" })
  for (const nom of ["Candidature", "Logement et paiements", "Vie en cité"]) {
    await expect(services.getByRole("heading", { name: nom, exact: true })).toBeVisible()
  }
  await expect(services.getByRole("link")).toHaveCount(8)

  await connecter(page, "21A0457UY1")
  await expect(page).toHaveURL(/\/etudiant$/, { timeout: 20_000 })
  await page.goto("/")
  await expect(monEspace).toHaveAttribute("href", "/etudiant")
  await expect(connexion).toHaveCount(0)
  expect(await sansDebordement(page)).toBe(true)
  await monEspace.click()
  await expect(page.getByRole("heading", { name: "Espace étudiant", level: 1 })).toBeVisible()

  const cookiesSession = (await context.cookies()).filter((cookie) => cookie.name === "dcou_session")
  expect(cookiesSession).toHaveLength(1)
  const deconnexion = await page.request.post("/api/auth/logout", { headers: { origin: new URL(baseURL!).origin } })
  expect(deconnexion.ok()).toBe(true)
  await context.addCookies(cookiesSession)
  await page.goto("/")
  await expect(monEspace).toHaveCount(0)
  await expect(connexion).toHaveAttribute("href", "/connexion")

  for (const chemin of ["/etudiant", "/dcou"]) {
    await page.goto(chemin)
    await expect(page).toHaveURL(/\/connexion\?next=/)
  }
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

test("scan caméra : aperçu, OCR local et confirmation de l’étudiant", async ({ page, browser, baseURL }) => {
  const origine = new URL(baseURL!).origin
  const admin = await browser.newContext({ baseURL })
  const headers = { origin: origine }
  try {
    expect((await admin.request.post("/api/auth/login", {
      headers, data: { identifiant: "d.abena@dcou.uy1.cm", motDePasse: "dcou2025" },
    })).ok()).toBe(true)
    const parametres = await (await admin.request.get("/api/parametres")).json()
    expect((await admin.request.put("/api/parametres", {
      headers, data: { ...parametres, options: { ...parametres.options, validationOcr: true } },
    })).ok()).toBe(true)
    try {
      const suffixe = Date.now().toString(36)
      const naissance = `${new Date().getUTCFullYear() - 21}-01-15`
      expect((await page.request.post("/api/auth/register", {
        headers, data: {
          nom: "Compte", prenom: "Nina", email: `camera-${suffixe}@test.local`, matricule: `CAM${suffixe}`,
          telephone: "677000001", dateNaissance: naissance, motDePasse: "compte-essai-01",
        },
      })).ok()).toBe(true)
      await page.addInitScript(() => {
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
          const canvas = document.createElement("canvas")
          canvas.width = 1240
          canvas.height = 600
          const ctx = canvas.getContext("2d")!
          const dessiner = () => {
            ctx.fillStyle = "white"
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            ctx.fillStyle = "black"
            ctx.font = "54px Arial"
            ctx.fillText("Nom : AUTRE", 55, 120)
            ctx.fillText("Date de naissance : 01/01/2000", 55, 240)
            ctx.fillText("Lieu de naissance : Yaoundé", 55, 360)
          }
          dessiner()
          const flux = canvas.captureStream(12)
          const intervalle = setInterval(() => {
            if (flux.getTracks().every((piste) => piste.readyState === "ended")) clearInterval(intervalle)
            else dessiner()
          }, 75)
          return flux
        } })
      })
      await page.goto("/etudiant/demande")
      await page.getByRole("button", { name: "Prendre une photo" }).click()
      await page.getByRole("button", { name: "Capturer" }).click()
      await expect(page.getByAltText("Aperçu de la photo prise")).toBeVisible()
      await page.getByRole("button", { name: "Utiliser cette photo" }).click()
      await expect(page.getByText("Informations à vérifier")).toBeVisible({ timeout: 24_000 })
      await expect(page.getByLabel("Lieu de naissance")).toHaveValue("")
      await page.getByRole("button", { name: "Appliquer les suggestions" }).click()
      await expect(page.getByLabel("Lieu de naissance")).toHaveValue("Yaoundé")
      await expect(page.getByLabel(/^Nom\(s\)/)).toHaveValue("Compte")
      await expect(page.getByLabel("Date de naissance")).toHaveValue(naissance)
    } finally {
      await admin.request.put("/api/parametres", { headers, data: parametres })
    }
  } finally {
    await admin.close()
  }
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
    headers: { origin: new URL(page.url()).origin },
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
  const deliberation = page.getByRole("dialog", { name: "Délibération du dossier" })
  await expect(deliberation).toBeVisible()
  await deliberation.getByRole("button", { name: "Fermer", exact: true }).click()
  await expect(deliberation).toBeHidden()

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
  const remise = page.getByRole("dialog", { name: "Remettre une clé" })
  await expect(remise).toBeVisible()
  await remise.getByRole("button", { name: "Fermer", exact: true }).click()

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
    ["Accueil", "Nouvelle entrée"],
    ["Attente & choix", "Tirer la loterie"],
    ["Actifs", "Ajouter un actif"],
    ["PWA", "Application mobile / hors ligne"],
  ] as const) {
    await page.getByRole("button", { name: onglet, exact: true }).click()
    await expect(page.getByText(texte).first()).toBeVisible()
  }

  await page.goto("/connexion")
  await page.getByLabel("Matricule ou adresse email").fill("21A0457UY1")
  await page.getByLabel("Mot de passe", { exact: true }).fill("dcou2025")
  await page.locator("form").getByRole("button", { name: "Se connecter" }).click()
  await expect(page).toHaveURL(/\/etudiant/)
  await page.goto("/etudiant/services")
  await expect(page.getByRole("heading", { name: "Services & vie résidentielle", level: 1 })).toBeVisible()
  await expect(page.getByText("Documents").first()).toBeVisible()
})
