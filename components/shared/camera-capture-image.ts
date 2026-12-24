import { creerI18n, type Locale } from "../../lib/i18n"

export type CameraCaptureMode = "document" | "photo-identite"

export const TAILLE_MIN_PHOTO_IDENTITE = 473

export function cadreCapture(largeur: number, hauteur: number, mode: CameraCaptureMode, locale: Locale = "fr") {
  const { t } = creerI18n(locale)
  if (!largeur || !hauteur) throw new Error(t("L’image n’est pas encore disponible.", "The image isn't available yet."))
  if (mode === "document") return { x: 0, y: 0, largeur, hauteur }

  const cote = Math.min(largeur, hauteur)
  if (cote < TAILLE_MIN_PHOTO_IDENTITE) {
    throw new Error(t(
      `L’image est trop petite pour une photo 4×4 (${TAILLE_MIN_PHOTO_IDENTITE} × ${TAILLE_MIN_PHOTO_IDENTITE} px minimum). Essayez une caméra de meilleure résolution ou choisissez un fichier.`,
      `The image is too small for a 4 × 4 photo (at least ${TAILLE_MIN_PHOTO_IDENTITE} × ${TAILLE_MIN_PHOTO_IDENTITE} px). Try a higher-resolution camera or choose a file.`,
    ))
  }
  return { x: (largeur - cote) / 2, y: (hauteur - cote) / 2, largeur: cote, hauteur: cote }
}

export function encoderCapture(source: CanvasImageSource, largeur: number, hauteur: number, mode: CameraCaptureMode, locale: Locale = "fr") {
  const { t } = creerI18n(locale)
  const cadre = cadreCapture(largeur, hauteur, mode, locale)
  const facteur = Math.min(1, 2400 / Math.max(cadre.largeur, cadre.hauteur))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(cadre.largeur * facteur)
  canvas.height = Math.round(cadre.hauteur * facteur)
  const contexte = canvas.getContext("2d", { alpha: false })
  if (!contexte) throw new Error(t("Impossible de préparer la photo.", "Couldn't prepare the photo."))
  contexte.fillStyle = "#fff"
  contexte.fillRect(0, 0, canvas.width, canvas.height)
  contexte.drawImage(source, cadre.x, cadre.y, cadre.largeur, cadre.hauteur, 0, 0, canvas.width, canvas.height)

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || blob.type !== "image/jpeg") {
        reject(new Error(t("Impossible d’enregistrer la photo en JPG.", "Couldn't save the photo as a JPG.")))
        return
      }
      resolve(new File([blob], `${mode === "photo-identite" ? "photo-identite" : "document"}.jpg`, { type: blob.type }))
    }, "image/jpeg", 0.94)
  })
}
