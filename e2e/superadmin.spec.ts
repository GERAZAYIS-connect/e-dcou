import { expect, test } from "@playwright/test"
import sharp from "sharp"
import { codeTotp } from "../lib/server/totp"

const email = process.env.DCOU_TEST_SUPERADMIN_EMAIL
const motDePasse = process.env.DCOU_TEST_SUPERADMIN_PASSWORD

test("enrôlement TOTP, publication et retrait des photos depuis la superadministration", async ({ page }) => {
  test.skip(!email || !motDePasse || !process.env.DCOU_TEST_DATA_DIR, "Nécessite un compte de test dédié et une base isolée neuve.")

  await page.goto("/superadmin")
  await expect(page).toHaveURL(/\/connexion\?next=/)
  await page.getByLabel("Matricule ou adresse email").fill(email!)
  await page.getByLabel("Mot de passe", { exact: true }).fill(motDePasse!)
  await page.locator("form").getByRole("button", { name: "Se connecter" }).click()
  await expect(page).toHaveURL(/\/dcou\/parametres$/)
  await page.goto("/superadmin")
  await expect(page).toHaveURL(/\/dcou\/parametres$/)
  await page.getByRole("button", { name: "Configurer", exact: true }).click()
  await page.getByLabel("Mot de passe actuel").fill(motDePasse!)
  const setup = page.waitForResponse((response) => response.url().endsWith("/api/auth/2fa/setup") && response.ok())
  await page.getByRole("button", { name: "Continuer", exact: true }).click()
  const { secret } = await (await setup).json()
  await page.getByLabel("Code de la nouvelle application").fill(codeTotp(secret))
  await page.getByRole("button", { name: "Activer", exact: true }).click()
  await expect(page).toHaveURL(/\/superadmin$/)
  await expect(page.getByRole("heading", { name: "Superadministration", exact: true })).toBeVisible()

  const buffer = await sharp({ create: { width: 900, height: 600, channels: 3, background: "blue" } }).jpeg().toBuffer()
  const photo = { name: "test.jpg", mimeType: "image/jpeg", buffer }
  const articles = page.getByRole("article")
  const bandeau = articles.filter({ has: page.getByRole("heading", { name: "Bandeau d’accueil" }) })
  const cite = articles.filter({ has: page.getByRole("heading", { name: "Ancienne Cité Universitaire" }) })
  for (const carte of [bandeau, cite]) {
    await carte.getByLabel("Choisir une photo").setInputFiles(photo)
    await carte.getByRole("button", { name: "Publier", exact: true }).click()
    await expect(carte.getByText("Photo publiée", { exact: true })).toBeVisible()
  }
  const urlBandeau = await bandeau.locator("img").getAttribute("src")
  const urlCite = await cite.locator("img").getAttribute("src")

  await page.getByRole("link", { name: "Voir la page d’accueil" }).click()
  await expect(page.getByRole("banner").getByRole("link", { name: "Mon espace" })).toHaveAttribute("href", "/superadmin")
  await expect(page.locator("main > section").first()).toHaveAttribute("style", new RegExp(urlBandeau!))
  const image = page.locator(`#cites img[src="${urlCite}"]`)
  await expect(image).toHaveAttribute("loading", "lazy")
  await image.scrollIntoViewIfNeeded()
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

  await page.getByRole("banner").getByRole("link", { name: "Mon espace" }).click()
  for (const carte of [bandeau, cite]) {
    page.once("dialog", (dialog) => void dialog.accept())
    await carte.getByRole("button", { name: "Retirer" }).click()
    await expect(carte.getByText("Aucune photo personnalisée")).toBeVisible()
  }
  for (const url of [urlBandeau, urlCite]) {
    expect((await page.request.get(url!)).status()).toBe(404)
  }
})
