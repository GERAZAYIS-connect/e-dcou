/** Accepte « PDF, JPG » comme « .pdf,.jpg » ; jpg et jpeg sont interchangeables. */
export function extensionsDepuisAccept(accept: string): string[] {
  const vues = new Set<string>()
  for (const brut of accept.split(",")) {
    const ext = brut.trim().toLowerCase().replace(/^\./, "")
    if (!ext) continue
    if (ext === "jpg" || ext === "jpeg") {
      vues.add("jpg")
      vues.add("jpeg")
    } else {
      vues.add(ext)
    }
  }
  return [...vues]
}

export function fichierCorrespondAccept(nom: string, accept: string): boolean {
  const point = nom.lastIndexOf(".")
  if (point < 0 || point === nom.length - 1) return false
  return extensionsDepuisAccept(accept).includes(nom.slice(point + 1).toLowerCase())
}
