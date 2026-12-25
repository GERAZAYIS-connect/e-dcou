import { randomUUID } from "node:crypto"
import sharp from "sharp"
import { MAX_IMAGE_PUBLIEE, MAX_IMAGE_SOURCE, type VueSuperadmin } from "../../medias-accueil"
import { synchroniserBase, type Db } from "../db"
import { audit, fail, formulaire, route, type Ctx } from "../http"
import { listerMediasAccueil } from "../medias-accueil"
import { limiter } from "../rate-limit"

const ACTION_MEDIA = { publier: "Photo d’accueil publiée", retirer: "Photo d’accueil retirée" } as const
const SIGNATURE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function vueSuperadmin(d: Db): VueSuperadmin {
  const chiffres = d.get<VueSuperadmin["chiffres"]>(`SELECT
    (SELECT COUNT(*) FROM users WHERE role = 'ETUDIANT' AND actif = 1) AS etudiants,
    (SELECT COUNT(*) FROM dossiers) AS dossiers,
    (SELECT COUNT(*) FROM chambres) AS chambres,
    (SELECT COUNT(*) FROM batiments) AS batiments,
    (SELECT COUNT(*) FROM paiements WHERE statut = 'Confirmé') AS paiementsConfirmes,
    (SELECT COUNT(*) FROM tickets WHERE statut IN ('Signalé', 'Assigné', 'En cours')) AS signalementsOuverts`)!
  return {
    chiffres,
    cites: d.all<{ nom: string }>("SELECT nom FROM cites ORDER BY nom").map(({ nom }) => nom),
    medias: listerMediasAccueil(d),
    journal: d.all(
      "SELECT id, action = ? AS publication, detail AS emplacement, created_at AS date FROM audit_log WHERE action IN (?, ?) ORDER BY id DESC LIMIT 8",
      ACTION_MEDIA.publier, ACTION_MEDIA.publier, ACTION_MEDIA.retirer,
    ),
  }
}

function emplacement(c: Ctx, cite: unknown) {
  if (cite === "") return null
  if (typeof cite !== "string" || cite.length > 80 || !c.db.get("SELECT 1 FROM cites WHERE nom = ?", cite))
    fail(404, "Cité introuvable.")
  return cite
}

async function optimiserMediaAccueil(fichier: Buffer, bandeau: boolean) {
  const jpeg = fichier[0] === 0xff && fichier[1] === 0xd8 && fichier[2] === 0xff
  const png = fichier.subarray(0, 8).equals(SIGNATURE_PNG)
  const webp = fichier.toString("latin1", 0, 4) === "RIFF" && fichier.toString("latin1", 8, 12) === "WEBP"
  if (!jpeg && !png && !webp) fail(400, "Utilisez une image fixe JPG, PNG ou WebP.")
  const image = sharp(fichier, { limitInputPixels: 24_000_000, failOn: "warning" })
  const meta = await image.metadata().catch(() => fail(400, "Image illisible ou trop grande."))
  if (meta.format !== (jpeg ? "jpeg" : png ? "png" : "webp") || (meta.pages ?? 1) !== 1)
    fail(400, "Utilisez une image fixe JPG, PNG ou WebP.")
  const normalisee = image.autoOrient().flatten({ background: "white" })
  const tailles = bandeau ? [1600, 1000] : [800, 560]
  try {
    for (const [quality, echelle] of [[78, 1], [60, 1], [50, 0.75], [45, 0.5]]) {
      const { data, info } = await normalisee.clone()
        .resize(Math.round(tailles[0] * echelle), Math.round(tailles[1] * echelle), { fit: "inside", withoutEnlargement: true })
        .webp({ quality }).toBuffer({ resolveWithObject: true })
      if (data.length <= MAX_IMAGE_PUBLIEE) return { data, largeur: info.width, hauteur: info.height }
    }
  } catch {
    fail(400, "Image illisible ou trop grande.")
  }
  fail(400, "L’image reste trop lourde après compression.")
}

route("GET", "/superadmin", ["SUPERADMIN"], (c) => vueSuperadmin(c.db))

route("PUT", "/superadmin/medias", ["SUPERADMIN"], async (c) => {
  limiter(c.db, `publication-photo:${c.user.id}`, 20, 10 * 60_000)
  const fd = await formulaire(c.req, MAX_IMAGE_SOURCE + 16 * 1024)
  const cible = fd.get("cite")
  const cite = emplacement(c, cible)
  const file = fd.get("file")
  if (!(file instanceof File) || !file.size || file.size > MAX_IMAGE_SOURCE)
    fail(400, "Ajoutez une image de 3 Mo maximum.")
  const { data, largeur, hauteur } = await optimiserMediaAccueil(Buffer.from(await file.arrayBuffer()), cite === null)
  const id = randomUUID()
  c.db.tx(() => {
    emplacement(c, cible)
    c.db.run("DELETE FROM medias_accueil WHERE cite IS ?", cite)
    c.db.run("INSERT INTO medias_accueil (id, cite, image, largeur, hauteur) VALUES (?, ?, ?, ?, ?)", id, cite, data, largeur, hauteur)
    audit(c, ACTION_MEDIA.publier, cite ?? "")
  })
  return vueSuperadmin(c.db)
})

route("DELETE", "/superadmin/medias", ["SUPERADMIN"], (c) => {
  c.db.tx(() => {
    const cite = emplacement(c, c.body.cite)
    const { changes } = c.db.run("DELETE FROM medias_accueil WHERE cite IS ? AND id = ?", cite, typeof c.body.id === "string" ? c.body.id : null)
    if (!Number(changes)) fail(409, "La photo a changé. Rechargez la page.")
    audit(c, ACTION_MEDIA.retirer, cite ?? "")
  })
  return vueSuperadmin(c.db)
})

route("GET", "/medias-accueil/:id", "public", (c) => {
  const { id } = c.params
  if (!/^[\da-f-]{36}$/.test(id)) fail(404, "Image introuvable.")
  const lire = () => c.db.get<{ image: ArrayBuffer | Uint8Array }>("SELECT image FROM medias_accueil WHERE id = ?", id)
  const media = lire() ?? (synchroniserBase() ? lire() : undefined)
  if (!media) fail(404, "Image introuvable.")
  const bytes = media.image instanceof ArrayBuffer ? new Uint8Array(media.image) : media.image
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  })
})
