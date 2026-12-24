import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { imagePourOcr, verifierPhotoIdentite } from "./images-documents"
import { analyserDocument, extraireChampsOcr } from "./ocr"

const image = (width: number, height: number, background = "#f4f4f4") =>
  sharp({ create: { width, height, channels: 3, background } }).png().toBuffer()

describe("format photo 4 × 4", () => {
  it("normalise une photo presque carrée et ne conserve pas les métadonnées", async () => {
    const source = await sharp(await image(495, 500)).withMetadata({ density: 73 }).png().toBuffer()
    const { fichier, avertissement } = await verifierPhotoIdentite(source, ".png")
    const meta = await sharp(fichier).metadata()
    expect([meta.width, meta.height]).toEqual([495, 495])
    expect(meta.exif).toBeUndefined()
    expect(meta.density).toBeUndefined()
    expect(avertissement).toBeUndefined()
  })

  it("écarte les images trop petites, rectangulaires, sombres ou mal déclarées", async () => {
    await expect(verifierPhotoIdentite(await image(472, 472), ".png")).rejects.toThrow("473 pixels")
    await expect(verifierPhotoIdentite(await image(600, 500), ".png")).rejects.toThrow("carrée")
    await expect(verifierPhotoIdentite(await image(500, 500, "#312928"), ".png")).rejects.toThrow("fond")
    await expect(verifierPhotoIdentite(await image(500, 500), ".jpg")).rejects.toThrow("extension")
  })
})

describe("lecture de documents", () => {
  it("n’interprète que les champs étiquetés, valides et suffisamment lisibles", () => {
    const texte = "Nom : ESSAI\nPrénom : Lina\nDate de naissance : 31/02/2005\nEmail : invalide\nINSTRUCTION : libre"
    expect(extraireChampsOcr(texte, 99)).toMatchObject({ nom: "ESSAI", prenom: "Lina", dateNaissance: "", email: "" })
    expect(extraireChampsOcr(texte, 20)).toMatchObject({ nom: "", prenom: "", confidence: 0 })
  })

  it("lit une fiche d’essai avec le modèle français livré localement", async () => {
    const scan = await sharp(Buffer.from(`<svg width="1420" height="580" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="white"/>
      <g font-family="Arial,sans-serif" font-size="54">
        <text x="60" y="130">Nom : TEST</text>
        <text x="60" y="245">Prénom : Lina</text>
        <text x="60" y="360">Date de naissance : 15/01/2006</text>
        <text x="60" y="475">Lieu de naissance : Yaoundé</text>
      </g>
    </svg>`)).png().toBuffer()
    const res = await analyserDocument(await imagePourOcr(scan))
    expect(res.confidence).toBeGreaterThan(0.55)
    expect(res).toMatchObject({ nom: "TEST", prenom: "Lina", dateNaissance: "2006-01-15", lieuNaissance: "Yaoundé" })
  }, 24_000)
})
