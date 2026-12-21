"use client"

// Documents PDF produits dans le navigateur et téléchargés directement, sans passer par la fenêtre d'impression.

import { jsPDF } from "jspdf"
import QRCode from "qrcode"
import { CAUTION, engagements, type DossierRecord, type PvDonnees } from "../types"

const M = 10 // marge (mm)
const L = 210 - 2 * M // largeur utile d'un A4
const H = 297

const oui = (v: boolean | undefined) => (v ? "OUI" : "NON")
const fr = (n: number) => n.toLocaleString("fr-FR").replace(/\s/g, ".")
/** Les polices standard d'un PDF ne couvrent que le Latin-1 : on remplace les rares caractères hors jeu. */
const net = (s: string | undefined | null) =>
  (s ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/[\u2019\u2018]/g, "'").replace(/\u2013/g, "-").replace(/\u0153/g, "oe").replace(/\u0152/g, "OE")

type Segment = [texte: string, gras?: boolean]

/** Écrit une ligne de segments normaux et gras avec retour à la ligne ; renvoie l'ordonnée suivante. */
function ecrire(doc: jsPDF, segments: Segment[], x: number, y: number, largeur: number, interligne: number, maxLignes = 99): number {
  let cx = x
  let lignes = 1
  for (const [texte, gras] of segments) {
    doc.setFont("helvetica", gras ? "bold" : "normal")
    // Chaque mot est écrit avec l'espace qui le suit : l'espacement reste juste d'un segment à l'autre.
    for (const mot of net(texte).match(/\s*\S+\s*/g) ?? []) {
      const debutDeLigne = cx === x
      const m = debutDeLigne ? mot.trimStart() : mot
      if (cx + doc.getTextWidth(m.trimEnd()) > x + largeur && !debutDeLigne) {
        if (++lignes > maxLignes) return y + interligne
        cx = x
        y += interligne
        doc.text(mot.trimStart(), cx, y)
        cx += doc.getTextWidth(mot.trimStart())
        continue
      }
      doc.text(m, cx, y)
      cx += doc.getTextWidth(m)
    }
  }
  doc.setFont("helvetica", "normal")
  return y + interligne
}

function tableau(doc: jsPDF, y: number, titre: string | null, colonnes: [string, string | undefined][]): number {
  if (titre) {
    doc.setFont("helvetica", "bold").setFontSize(9)
    doc.text(net(titre).toUpperCase(), M, y + 3.2)
    y += 5
  }
  const w = L / colonnes.length
  const pas = 3
  const ligne = (cellules: string[], gras: boolean, majuscules: boolean) => {
    doc.setFont("helvetica", gras ? "bold" : "normal")
    // Deux lignes au plus par cellule, pour que la fiche tienne sur une page quelle que soit la saisie :
    // un texte trop long est d'abord écrit plus petit, et tronqué seulement en dernier recours.
    const blocs = cellules.map((c) => {
      const texte = net(majuscules ? c.toUpperCase() : c) || "-"
      for (const corps of [7.2, 6.6, 6, 5.4, 4.8]) {
        doc.setFontSize(corps)
        const lignes = doc.splitTextToSize(texte, w - 2) as string[]
        if (lignes.length <= 2 || corps === 4.8)
          return { corps, lignes: lignes.length > 2 ? [lignes[0], lignes[1].slice(0, -3) + "..."] : lignes }
      }
      return { corps: 7.2, lignes: [texte] }
    })
    const h = Math.max(...blocs.map((b) => b.lignes.length)) * pas
    blocs.forEach((b, i) => doc.setFontSize(b.corps).text(b.lignes, M + i * w + 1, y + 3))
    y += h + 2
    doc.setDrawColor(190).setLineWidth(0.15).line(M, y, M + L, y)
  }
  ligne(colonnes.map(([label]) => label), true, false)
  ligne(colonnes.map(([, v]) => v ?? ""), false, true)
  return y + 1.5
}

async function image(url: string): Promise<{ data: string; format: "PNG" | "JPEG"; w: number; h: number } | null> {
  try {
    const blob = await (await fetch(url, { credentials: "same-origin" })).blob()
    if (!/image\/(png|jpeg)/.test(blob.type)) return null
    const data = await new Promise<string>((ok, ko) => {
      const r = new FileReader()
      r.onload = () => ok(r.result as string)
      r.onerror = ko
      r.readAsDataURL(blob)
    })
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image()
      i.onload = () => ok(i)
      i.onerror = ko
      i.src = data
    })
    return { data, format: blob.type.includes("png") ? "PNG" : "JPEG", w: img.naturalWidth, h: img.naturalHeight }
  } catch {
    return null
  }
}

type Photo = Awaited<ReturnType<typeof image>>

/** QR code de vérification, généré localement (data URL PNG). */
async function qrImage(value: string): Promise<string | null> {
  try {
    return await QRCode.toDataURL(value, { margin: 1, width: 512, errorCorrectionLevel: "M" })
  } catch {
    return null
  }
}

/** Blason de l'université, centré horizontalement sur la page. */
function blasonCentre(doc: jsPDF, blason: Photo, y: number, hauteur: number) {
  if (!blason) return
  const largeur = (blason.w * hauteur) / blason.h
  doc.addImage(blason.data, blason.format, 105 - largeur / 2, y, largeur, hauteur)
}

/** Dessine la fiche avec un corps de texte donné pour l'engagement ; renvoie l'ordonnée de fin du texte. */
function dessinerFiche(d: DossierRecord, tarifs: { Commune: number; Individuelle: number }, photo: Photo, blason: Photo, corps: number): { doc: jsPDF; fin: number } {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })
  const f = d.fiche!
  const nom = `${d.nom} ${d.prenom ?? ""}`.trim().toUpperCase()
  const lieu = (d.lieuNaissance ?? "-").toUpperCase()
  const loyer = (t: number) => Math.max(0, t - CAUTION)

  // Comme sur l'imprimé officiel : blason centré en haut de page, intitulé dessous ; cadre photo à droite.
  const centre = 105
  blasonCentre(doc, blason, M, 24)
  doc.setTextColor(0).setFont("helvetica", "bold").setFontSize(10.5)
  doc.text("Demande de chambre à la Cité Universitaire de l'UY1", centre, 40, { align: "center" })
  doc.text(`sous le numéro d'ordre : ${d.ordre}`, centre, 45, { align: "center" })
  doc.setFont("helvetica", "normal").setFontSize(7.5)
  doc.text(`ANNÉE ACADÉMIQUE ${net(d.anneeAcademique).replace(/\s*-\s*/, " / ")}`, centre, 50.5, { align: "center" })

  // Cadre de la photo d'identité 4x4.
  const px = M + L - 32
  const [pw, ph] = [32, 38]
  if (photo) {
    const k = Math.min(pw / photo.w, ph / photo.h)
    doc.addImage(photo.data, photo.format, px + (pw - photo.w * k) / 2, M + (ph - photo.h * k) / 2, photo.w * k, photo.h * k)
  } else {
    doc.setFontSize(7.5).setTextColor(120)
    doc.text(["Photo 4 x 4", "à coller ici"], px + pw / 2, M + ph / 2 - 1, { align: "center" })
    doc.setTextColor(0)
  }
  doc.setDrawColor(0).setLineWidth(0.3).rect(px, M, pw, ph)

  let y = 54
  y = tableau(doc, y, "État-civil du candidat", [
    ["Noms et prénoms", nom],
    ["Date et lieu de naissance", `${d.dateNaissance ?? "-"} à ${lieu}`],
    ["Sexe", f.sexe],
    ["Handicap", oui(d.handicap)],
    ["E-mail", d.email],
  ])
  y = tableau(doc, y, null, [
    ["Résidence actuelle", f.residenceActuelle],
    ["Téléphone", d.telephone],
    ["Nationalité", f.nationalite],
    ["Région d'origine", f.regionOrigine],
    ["Département d'origine", f.departementOrigine],
  ])
  y = tableau(doc, y + 1, "Cursus scolaire", [
    ["Établissement", d.faculte],
    ["N° matricule", d.matricule],
    ["Niveau d'études", d.niveau],
    ["Filière", f.filiere],
    ["Niveau/classe reprise", f.classeReprise],
    ["Avez-vous habité la Cité-U ?", oui(f.dejaHabite)],
    ["La 1ère année", f.dejaHabite ? f.premiereAnnee : ""],
    ["La dernière année", f.dejaHabite ? f.derniereAnnee : ""],
  ])
  y = tableau(doc, y + 1, "Autres renseignements", [
    ["Nom du père", f.nomPere],
    ["Profession du père", f.professionPere],
    ["Nom de la mère", f.nomMere],
    ["Profession de la mère", f.professionMere],
    ["Adresse des parents", d.adresseFamille],
    ["Correspondant à Yaoundé", f.correspondant],
    ["Téléphone", f.telephoneCorrespondant],
    ["Ville/Adresse", f.villeCorrespondant],
  ])
  y = tableau(doc, y + 1, "Sports et arts", [
    ["Pratiquez-vous un sport ?", oui(f.sport)],
    ["Pratiquez-vous un art ?", oui(f.art)],
  ])
  doc.setFontSize(7.2).setFont("helvetica", "normal")
  doc.text("Je déclare sur l'honneur que les informations saisies sont exactes.", M + 1, y + 2)
  doc.setFont("helvetica", "bold").text("CONFIRMÉE", M + L - 1, y + 2, { align: "right" })
  y += 4
  doc.setDrawColor(190).setLineWidth(0.15).line(M, y, M + L, y)

  // Engagement
  y += 5
  doc.setFont("helvetica", "bold").setFontSize(9).text("ENGAGEMENT", M, y)
  doc.setFontSize(corps)
  const pas = corps * 0.43
  y += pas + 0.5
  y = ecrire(doc, [["Je soussigné(e), "], [nom, true], [", né(e) le "], [d.dateNaissance ?? "-", true], [" à "], [lieu, true]], M, y, L, pas, 2)
  y = ecrire(doc, [["Téléphone : "], [d.telephone ?? "-", true], [" Email : "], [d.email ?? "-", true]], M, y, L, pas, 1)
  y = ecrire(doc, [["Établissement : "], [(d.faculte ?? "-").toUpperCase(), true], [" Filière : "], [f.filiere.toUpperCase(), true], [" Niveau : "], [d.niveau ?? "-", true], [" Matricule : "], [d.matricule, true]], M, y, L, pas, 2)
  y = ecrire(doc, [["m'engage, au cas où une chambre venait à m'être attribuée, à respecter scrupuleusement le Règlement Intérieur de la Cité Universitaire, et notamment :"]], M, y, L, pas)
  const puce = (segments: Segment[], retrait: number) => {
    doc.setFont("helvetica", "normal").text("•", M + retrait - 3, y)
    y = ecrire(doc, segments, M + retrait, y, L - retrait, pas)
  }
  puce([["à payer intégralement mon loyer annuel (dix (10) mois allant du 1er octobre au 31 juillet de l'année académique en cours) soit :"]], 5)
  puce([["Chambre individuelle : "], [`${fr(loyer(tarifs.Individuelle) / 10)} Frs x 10 = ${fr(loyer(tarifs.Individuelle))} Frs (loyer) + ${fr(CAUTION)} Frs (caution) = ${fr(tarifs.Individuelle)} Frs ;`, true]], 10)
  puce([["Chambre collective : "], [`${fr(loyer(tarifs.Commune) / 10)} Frs x 10 = ${fr(loyer(tarifs.Commune))} Frs (loyer) + ${fr(CAUTION)} Frs (caution) = ${fr(tarifs.Commune)} Frs ;`, true]], 10)
  engagements.forEach((e, i) => puce([[e, i === 0]], 5))
  y = ecrire(doc, [["Faute pour moi d'observer scrupuleusement ces points du Règlement Intérieur, j'accepte que me soient appliquées les sanctions prévues par ledit Règlement."]], M, y, L, pas)

  const fin = y
  doc.setFontSize(8.5).setFont("helvetica", "normal")
  doc.text("LU ET APPROUVÉ", M, y + 5)
  doc.text("Signature", M, y + 9)
  doc.setFontSize(6.5).setTextColor(110)
  doc.text(net(`Engagement accepté en ligne le ${f.engagementLe} par ${nom} - dossier ${d.numero}.`), M, H - M)
  return { doc, fin }
}

/** Fiche de logement officielle : exactement une page A4, téléchargée en PDF. */
export async function ficheLogementPdf(d: DossierRecord, tarifs: { Commune: number; Individuelle: number }) {
  if (!d.fiche) return recapitulatifPdf(d)
  const piece = d.pieces.find((p) => /photo/i.test(p.nom) && p.fileId)
  const photo = piece ? await image(`/api/files/${piece.fileId}`) : null
  // Le corps du texte est réduit tant que l'engagement ne laisse pas 30 mm pour la signature : jamais de seconde page.
  const blason = await image("/blason-uy1.png")
  let rendu = dessinerFiche(d, tarifs, photo, blason, 8.2)
  for (const corps of [7.8, 7.4, 7, 6.6, 6.2, 5.8]) {
    if (rendu.fin <= H - M - 30) break
    rendu = dessinerFiche(d, tarifs, photo, blason, corps)
  }
  rendu.doc.save(`Fiche_logement_${d.numero}.pdf`)
}

/** Document simple : en-tête de la DCOU, sections de lignes « libellé : valeur », pied de page. */
export async function documentPdf(
  fichier: string,
  titre: string,
  sections: { titre?: string; lignes: [string, string][] }[],
  pied?: string,
  verification?: { url: string; code?: string; signature?: string },
) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })
  blasonCentre(doc, await image("/blason-uy1.png"), 12, 24)
  doc.setFont("helvetica", "normal").setFontSize(8)
  doc.text("RÉPUBLIQUE DU CAMEROUN - UNIVERSITÉ DE YAOUNDÉ I", 105, 42, { align: "center" })
  doc.text("DIRECTION DU CENTRE DES OEUVRES UNIVERSITAIRES", 105, 46.5, { align: "center" })
  doc.setFont("helvetica", "bold").setFontSize(14).text(net(titre), 105, 58, { align: "center" })
  doc.setDrawColor(255, 103, 37).setLineWidth(0.8).line(85, 62, 125, 62)
  let y = 74
  const reserve = verification ? 62 : 25
  for (const s of sections) {
    if (s.titre) {
      doc.setFont("helvetica", "bold").setFontSize(10).text(net(s.titre).toUpperCase(), 20, y)
      y += 6
    }
    doc.setFontSize(10)
    for (const [label, valeur] of s.lignes) {
      const lignes = doc.splitTextToSize(net(valeur) || "-", 100) as string[]
      if (y + lignes.length * 5 > H - reserve) {
        doc.addPage()
        y = 20
      }
      doc.setFont("helvetica", "normal").setTextColor(90).text(net(label), 20, y)
      doc.setTextColor(0).setFont("helvetica", "bold").text(lignes, 190, y, { align: "right" })
      y += lignes.length * 5 + 1.5
      doc.setDrawColor(225).setLineWidth(0.1).line(20, y - 3, 190, y - 3)
    }
    y += 5
  }
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(110)
  doc.text(doc.splitTextToSize(net(pied ?? "Document produit par la plateforme des cités universitaires de l'UY1."), 170), 20, H - 16)
  if (verification) {
    const qr = await qrImage(verification.url)
    if (qr) {
      const qy = H - 56
      doc.addImage(qr, "PNG", 20, qy, 34, 34)
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(0).text("Document signé numériquement", 58, qy + 5)
      doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(90)
      doc.text(["Scannez ce QR code pour vérifier", "l'authenticité du document."], 58, qy + 10)
      if (verification.code) doc.setFont("courier", "normal").text(verification.code, 58, qy + 18)
      if (verification.signature) doc.text(`Signature : ${verification.signature.slice(0, 32)}…`, 58, qy + 23)
    }
  }
  doc.save(fichier)
}

/** Récapitulatif d'un dossier : état, logement, pièces et situation financière. */
export function recapitulatifPdf(d: DossierRecord, titre = "Récapitulatif du dossier de logement") {
  const p = d.paiement
  return documentPdf(`Dossier_${d.numero}.pdf`, titre, [
    { lignes: [["Numéro de dossier", d.numero], ["Date de dépôt", d.date], ["Statut", d.statut]] },
    {
      titre: "Étudiant",
      lignes: [["Nom et prénom", `${d.nom} ${d.prenom ?? ""}`.trim()], ["Matricule", d.matricule], ["Établissement", d.faculte ?? "-"], ["Niveau", d.niveau ?? "-"], ["Téléphone", d.telephone ?? "-"], ["E-mail", d.email ?? "-"]],
    },
    {
      titre: "Logement",
      lignes: [["Cité demandée", d.cite], ["Type de chambre", d.typeChambre === "Commune" ? "Collective" : d.typeChambre], ["Chambre attribuée", d.chambre ? `${d.chambre.numero} - Bâtiment ${d.chambre.batiment}, ${d.chambre.niveau}` : "Aucune pour le moment"]],
    },
    { titre: "Pièces justificatives", lignes: d.pieces.map((x): [string, string] => [x.nom, x.statut]) },
    ...(p
      ? [{ titre: "Situation financière", lignes: [["Montant dû", `${fr(p.total)} FCFA`], ["Montant réglé", `${fr(p.paye)} FCFA`], ["Solde restant", `${fr(Math.max(0, p.total - p.paye))} FCFA`], ["Échéance", p.echeance]] as [string, string][] }]
      : []),
  ])
}

/** Reçu de paiement, vérifiable grâce à son code de validation et son QR code. */
export function recuPdf(r: {
  reference: string
  titre: string
  lignes: [string, string][]
  montant?: number
  reste?: number
  verification?: { url: string; code?: string; signature?: string }
}) {
  return documentPdf(
    `Recu_${r.reference}.pdf`,
    r.titre,
    [
      { lignes: [["Référence du reçu", r.reference], ...r.lignes] },
      ...(r.montant !== undefined
        ? [{ titre: "Montant", lignes: [["Montant réglé", `${fr(r.montant)} FCFA`], ...(r.reste ? ([["Solde restant à régler", `${fr(r.reste)} FCFA`]] as [string, string][]) : [])] as [string, string][] }]
        : []),
    ],
    "Reçu vérifiable en ligne sur la page « Vérifier un reçu », avec son numéro ou son code de validation.",
    r.verification,
  )
}

/** Procès-verbal de commission signé, avec QR code de vérification. */
export function pvPdf(pv: PvDonnees, meta: { code: string; signature: string; verificationUrl: string; signeLe?: string }) {
  const sections: { titre?: string; lignes: [string, string][] }[] = [
    {
      lignes: [
        ["Session", pv.session.titre],
        ["Identifiant", pv.session.id],
        ["Date et heure", `${pv.session.date} à ${pv.session.heure}`],
        ["Statut", pv.session.statut],
        ["Quorum", `${pv.session.quorum ? "ATTEINT" : "NON ATTEINT"} (${pv.session.membresPresents}/${pv.session.membresTotaux})`],
        ["Dossiers délibérés", String(pv.dossiers.length)],
        ["Document signé le", meta.signeLe ?? "—"],
      ],
    },
    {
      titre: "Membres de la commission",
      lignes: pv.membres.map((m): [string, string] => [`${m.nom} (${m.role})`, m.presence]),
    },
    ...pv.dossiers.map((x): { titre: string; lignes: [string, string][] } => ({
      titre: `Dossier ${x.numero}`,
      lignes: [
        ["Étudiant", x.nom],
        ["Matricule", x.matricule],
        ["Établissement", x.faculte],
        ["Score", `${x.score}/100`],
        ["Statut commission", x.statut],
        ["Chambre", x.chambre ?? "En attente"],
        ...x.votes.map((v): [string, string] => [
          `Vote ${v.membre} (${v.role})`,
          `${v.decision} · ${v.note}/5${v.commentaire ? ` · ${v.commentaire}` : ""}`,
        ]),
      ],
    })),
  ]
  return documentPdf(
    `PV_Commission_${pv.session.id}.pdf`,
    "Procès-verbal de la commission d'attribution des logements",
    sections,
    `PV signé numériquement. Vérification publique avec le code ${meta.code}.`,
    { url: meta.verificationUrl, code: meta.code, signature: meta.signature },
  )
}
