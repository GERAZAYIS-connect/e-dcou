import { describe, expect, it } from "vitest"
import { cadreCapture, TAILLE_MIN_PHOTO_IDENTITE } from "./camera-capture-image"

describe("cadrage de la caméra", () => {
  it("conserve l’intégralité d’un document", () => {
    expect(cadreCapture(1080, 1920, "document")).toEqual({ x: 0, y: 0, largeur: 1080, hauteur: 1920 })
  })

  it("recadre une photo en carré centré en portrait comme en paysage", () => {
    expect(cadreCapture(1280, 720, "photo-identite")).toEqual({ x: 280, y: 0, largeur: 720, hauteur: 720 })
    expect(cadreCapture(720, 1280, "photo-identite")).toEqual({ x: 0, y: 280, largeur: 720, hauteur: 720 })
  })

  it("ne met pas à l’échelle une capture trop petite pour une photo 4×4", () => {
    expect(cadreCapture(640, TAILLE_MIN_PHOTO_IDENTITE, "photo-identite").largeur).toBe(TAILLE_MIN_PHOTO_IDENTITE)
    expect(() => cadreCapture(640, TAILLE_MIN_PHOTO_IDENTITE - 1, "photo-identite")).toThrow("trop petite")
  })

  it("refuse une capture tant que la vidéo n’a pas de dimensions", () => {
    expect(() => cadreCapture(0, 0, "document")).toThrow("pas encore disponible")
  })
})
