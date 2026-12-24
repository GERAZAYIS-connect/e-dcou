import { describe, expect, it } from "vitest"
import { extensionsDepuisAccept, fichierCorrespondAccept } from "./file-uploader-accept"

describe("formats acceptés par FileUploader", () => {
  it("reconnaît les extensions avec ou sans point", () => {
    expect(fichierCorrespondAccept("cni.pdf", "PDF, JPG, PNG")).toBe(true)
    expect(fichierCorrespondAccept("cni.pdf", ".pdf,.jpg,.jpeg,.png")).toBe(true)
    expect(fichierCorrespondAccept("photo.jpg", ".jpg,.jpeg,.png")).toBe(true)
    expect(fichierCorrespondAccept("photo.jpeg", "JPG, PNG")).toBe(true)
    expect(fichierCorrespondAccept("scan.PNG", ".pdf,.jpg,.jpeg,.png")).toBe(true)
  })

  it("refuse un format hors liste", () => {
    expect(fichierCorrespondAccept("photo.heic", "JPG, PNG")).toBe(false)
    expect(fichierCorrespondAccept("notes.txt", ".pdf,.jpg,.jpeg,.png")).toBe(false)
    expect(fichierCorrespondAccept("sans-extension", "PDF, JPG, PNG")).toBe(false)
  })

  it("produit un attribut accept HTML valide", () => {
    expect(extensionsDepuisAccept(".pdf,.jpg,.jpeg,.png").map((e) => `.${e}`).join(",")).toBe(".pdf,.jpg,.jpeg,.png")
    expect(extensionsDepuisAccept("PDF, JPG, PNG")).toEqual(["pdf", "jpg", "jpeg", "png"])
  })
})
