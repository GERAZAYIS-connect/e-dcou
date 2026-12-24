import sharp from "sharp"

export class ImageDocumentInvalide extends Error {}

const PIXELS_MAX = 25_000_000
export const PHOTO_IDENTITE_PIXELS_MIN = 473

function decode(data: Buffer) {
  return sharp(data, { limitInputPixels: PIXELS_MAX, failOn: "warning" })
}

async function image(data: Buffer) {
  const source = decode(data)
  let meta: Awaited<ReturnType<typeof source.metadata>>
  try {
    meta = await source.metadata()
  } catch {
    throw new ImageDocumentInvalide("Image illisible ou trop grande. Utilisez un JPG ou PNG de moins de 25 mégapixels.")
  }
  if ((meta.format !== "jpeg" && meta.format !== "png") || (meta.pages ?? 1) !== 1)
    throw new ImageDocumentInvalide("Utilisez une image JPG ou PNG fixe.")
  return { source, meta }
}

export async function verifierPhotoIdentite(data: Buffer, ext: string) {
  const { source, meta } = await image(data)
  if ((ext === ".png" ? "png" : "jpeg") !== meta.format)
    throw new ImageDocumentInvalide("Le contenu de la photo ne correspond pas à son extension.")
  const { width, height } = meta.autoOrient
  if (Math.min(width, height) < PHOTO_IDENTITE_PIXELS_MIN)
    throw new ImageDocumentInvalide(`La photo doit faire au moins ${PHOTO_IDENTITE_PIXELS_MIN} pixels de côté pour une impression 4 × 4 cm nette.`)
  if (Math.abs(width - height) / Math.max(width, height) > 0.02)
    throw new ImageDocumentInvalide("La photo 4 × 4 doit être carrée. Recadrez-la ou utilisez le mode caméra.")

  try {
    const format = meta.format === "jpeg" ? { format: "jpeg" as const, quality: 92 } : { format: "png" as const }
    const orientee = source.autoOrient().toColourspace("srgb")
    const echantillon = await orientee.clone().resize(48, 48, { fit: "fill" }).ensureAlpha().raw().toBuffer()
    let bordClair = 0
    let bordTotal = 0
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const i = (y * 48 + x) * 4
        if (echantillon[i + 3] < 250) throw new ImageDocumentInvalide("Le fond de la photo ne doit pas être transparent.")
        if (y >= 7 || (x >= 10 && x < 38)) continue
        const rgb = echantillon.subarray(i, i + 3)
        bordTotal++
        if (Math.min(...rgb) >= 175 && Math.max(...rgb) - Math.min(...rgb) <= 35) bordClair++
      }
    }
    if (bordClair / bordTotal < 0.2)
      throw new ImageDocumentInvalide("Le fond paraît sombre ou coloré. Reprenez la photo sur un fond blanc, sans ombre marquée.")
    const cote = Math.min(1200, width, height)
    const pixels = await orientee.removeAlpha().resize(cote, cote, { fit: "cover", position: "centre" }).raw().toBuffer({ resolveWithObject: true })
    const fichier = await sharp(pixels.data, { raw: pixels.info }).toFormat(format.format, format).toBuffer()
    return {
      fichier,
      avertissement: bordClair / bordTotal < 0.65
        ? "Le fond clair n’a pas pu être confirmé. Vérifiez le fond et le cadrage avant d’envoyer."
        : undefined,
    }
  } catch (e) {
    if (e instanceof ImageDocumentInvalide) throw e
    throw new ImageDocumentInvalide("La photo n’a pas pu être décodée. Enregistrez-la de nouveau en JPG ou PNG.")
  }
}

export async function imagePourOcr(data: Buffer) {
  const { source } = await image(data)
  try {
    return await source.autoOrient().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "white" }).greyscale().normalise().png().toBuffer()
  } catch {
    throw new ImageDocumentInvalide("Image illisible. Reprenez le scan en JPG ou PNG, avec davantage de lumière.")
  }
}
