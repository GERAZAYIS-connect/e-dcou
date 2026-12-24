"use client"

// Documents PDF produits dans le navigateur et téléchargés directement, sans passer par la fenêtre d'impression.

import { jsPDF } from "jspdf"
import QRCode from "qrcode"
import { creerI18n, type Locale } from "../i18n"
import { CAUTION, engagements, type DossierRecord, type PvDonnees } from "../types"

const M = 10 // marge (mm)
const L = 210 - 2 * M // largeur utile d'un A4
const H = 297

const fr = (n: number) => n.toLocaleString("fr-FR").replace(/\s/g, ".")
const montant = (n: number, locale: Locale, intl: string) => locale === "fr" ? fr(n) : n.toLocaleString(intl)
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
function dessinerFiche(d: DossierRecord, tarifs: { Commune: number; Individuelle: number }, photo: Photo, blason: Photo, corps: number, locale: Locale): { doc: jsPDF; fin: number } {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })
  const { t } = creerI18n(locale)
  const oui = (v?: boolean) => v ? t("OUI", "YES") : t("NON", "NO")
  const f = d.fiche!
  const nom = `${d.nom} ${d.prenom ?? ""}`.trim().toUpperCase()
  const lieu = (d.lieuNaissance ?? "-").toUpperCase()
  const loyer = (t: number) => Math.max(0, t - CAUTION)

  // Comme sur l'imprimé officiel : blason centré en haut de page, intitulé dessous ; cadre photo à droite.
  const centre = 105
  blasonCentre(doc, blason, M, 24)
  doc.setTextColor(0).setFont("helvetica", "bold").setFontSize(10.5)
  doc.text(t("Demande de chambre à la Cité Universitaire de l'UY1", "Application for a room in a UY1 university residence"), centre, 40, { align: "center" })
  doc.text(`${t("sous le numéro d'ordre :", "Sequence number:")} ${d.ordre}`, centre, 45, { align: "center" })
  doc.setFont("helvetica", "normal").setFontSize(7.5)
  doc.text(`${t("ANNÉE ACADÉMIQUE", "ACADEMIC YEAR")} ${net(d.anneeAcademique).replace(/\s*-\s*/, " / ")}`, centre, 50.5, { align: "center" })

  // Cadre de la photo d'identité 4x4.
  const px = M + L - 32
  const [pw, ph] = [32, 38]
  if (photo) {
    const k = Math.min(pw / photo.w, ph / photo.h)
    doc.addImage(photo.data, photo.format, px + (pw - photo.w * k) / 2, M + (ph - photo.h * k) / 2, photo.w * k, photo.h * k)
  } else {
    doc.setFontSize(7.5).setTextColor(120)
    doc.text([t("Photo 4 x 4", "4 x 4 photo"), t("à coller ici", "attach here")], px + pw / 2, M + ph / 2 - 1, { align: "center" })
    doc.setTextColor(0)
  }
  doc.setDrawColor(0).setLineWidth(0.3).rect(px, M, pw, ph)

  let y = 54
  y = tableau(doc, y, t("État-civil du candidat", "Applicant's personal details"), [
    [t("Noms et prénoms", "Full name"), nom],
    [t("Date et lieu de naissance", "Date and place of birth"), `${d.dateNaissance ?? "-"} ${t("à", "in")} ${lieu}`],
    [t("Sexe", "Sex"), f.sexe],
    [t("Handicap", "Disability"), oui(d.handicap)],
    [t("E-mail", "Email"), d.email],
  ])
  y = tableau(doc, y, null, [
    [t("Résidence actuelle", "Current address"), f.residenceActuelle],
    [t("Téléphone", "Phone"), d.telephone],
    [t("Nationalité", "Nationality"), f.nationalite],
    [t("Région d'origine", "Region of origin"), f.regionOrigine],
    [t("Département d'origine", "Division of origin"), f.departementOrigine],
  ])
  y = tableau(doc, y + 1, t("Cursus scolaire", "Academic history"), [
    [t("Établissement", "Institution"), d.faculte],
    [t("N° matricule", "Student ID"), d.matricule],
    [t("Niveau d'études", "Year of study"), d.niveau],
    [t("Filière", "Programme"), f.filiere],
    [t("Niveau/classe reprise", "Year or class repeated"), f.classeReprise],
    [t("Avez-vous habité la Cité-U ?", "Previously lived in a university residence?"), oui(f.dejaHabite)],
    [t("La 1ère année", "First year"), f.dejaHabite ? f.premiereAnnee : ""],
    [t("La dernière année", "Last year"), f.dejaHabite ? f.derniereAnnee : ""],
  ])
  y = tableau(doc, y + 1, t("Autres renseignements", "Additional information"), [
    [t("Nom du père", "Father's name"), f.nomPere],
    [t("Profession du père", "Father's occupation"), f.professionPere],
    [t("Nom de la mère", "Mother's name"), f.nomMere],
    [t("Profession de la mère", "Mother's occupation"), f.professionMere],
    [t("Adresse des parents", "Parents' address"), d.adresseFamille],
    [t("Correspondant à Yaoundé", "Contact in Yaoundé"), f.correspondant],
    [t("Téléphone", "Phone"), f.telephoneCorrespondant],
    [t("Ville/Adresse", "City / address"), f.villeCorrespondant],
  ])
  y = tableau(doc, y + 1, t("Sports et arts", "Sports and arts"), [
    [t("Pratiquez-vous un sport ?", "Do you play any sports?"), oui(f.sport)],
    [t("Pratiquez-vous un art ?", "Do you practise any arts?"), oui(f.art)],
  ])
  doc.setFontSize(7.2).setFont("helvetica", "normal")
  doc.text("Je déclare sur l'honneur que les informations saisies sont exactes.", M + 1, y + 2)
  doc.setFont("helvetica", "bold").text("CONFIRMÉE", M + L - 1, y + 2, { align: "right" })
  y += 4
  doc.setDrawColor(190).setLineWidth(0.15).line(M, y, M + L, y)

  // La déclaration sur l'honneur, l'engagement et les mentions de signature restent en français.
  y += 5
  doc.setFont("helvetica", "bold").setFontSize(9).text(t("ENGAGEMENT", "ENGAGEMENT - Official wording in French"), M, y)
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
export async function ficheLogementPdf(d: DossierRecord, tarifs: { Commune: number; Individuelle: number }, locale: Locale = "fr") {
  if (!d.fiche) return recapitulatifPdf(d, undefined, locale)
  const piece = d.pieces.find((p) => /photo/i.test(p.nom) && p.fileId)
  const photo = piece ? await image(`/api/files/${piece.fileId}`) : null
  // Le corps du texte est réduit tant que l'engagement ne laisse pas 30 mm pour la signature : jamais de seconde page.
  const blason = await image("/blason-uy1.png")
  let rendu = dessinerFiche(d, tarifs, photo, blason, 8.2, locale)
  for (const corps of [7.8, 7.4, 7, 6.6, 6.2, 5.8]) {
    if (rendu.fin <= H - M - 30) break
    rendu = dessinerFiche(d, tarifs, photo, blason, corps, locale)
  }
  rendu.doc.save(`Fiche_logement_${d.numero}.pdf`)
}

/** Document simple : en-tête de la DCOU, sections de lignes « libellé : valeur », pied de page. */
export async function documentPdf(
  fichier: string,
  titre: string,
  sections: { titre?: string; lignes: [string, string][] }[],
  { pied, verification, locale = "fr" }: {
    pied?: string
    verification?: { url: string; code?: string; signature?: string }
    locale?: Locale
  } = {},
) {
  const { t } = creerI18n(locale)
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })
  blasonCentre(doc, await image("/blason-uy1.png"), 12, 24)
  doc.setFont("helvetica", "normal").setFontSize(8)
  doc.text(t("RÉPUBLIQUE DU CAMEROUN - UNIVERSITÉ DE YAOUNDÉ I", "REPUBLIC OF CAMEROON - UNIVERSITY OF YAOUNDÉ I"), 105, 42, { align: "center" })
  doc.text(t("DIRECTION DU CENTRE DES OEUVRES UNIVERSITAIRES", "UNIVERSITY STUDENT SERVICES DIRECTORATE (DCOU)"), 105, 46.5, { align: "center" })
  doc.setFont("helvetica", "bold").setFontSize(14)
  const titreLignes = doc.splitTextToSize(net(titre), 170) as string[]
  doc.text(titreLignes, 105, 58, { align: "center" })
  const trait = 62 + Math.max(0, titreLignes.length - 1) * 6
  doc.setDrawColor(255, 103, 37).setLineWidth(0.8).line(85, trait, 125, trait)
  let y = trait + 12
  const reserve = verification ? 62 : 25
  const assurerPlace = (hauteur: number) => {
    if (y + hauteur > H - reserve) {
      doc.addPage()
      y = 20
    }
  }
  for (const s of sections) {
    if (s.titre) {
      assurerPlace(s.lignes.length ? 15 : 6)
      doc.setFont("helvetica", "bold").setFontSize(10).text(net(s.titre).toUpperCase(), 20, y)
      y += 6
    }
    doc.setFontSize(10)
    for (const [label, valeur] of s.lignes) {
      doc.setFont("helvetica", "normal")
      const libelle = doc.splitTextToSize(net(label), 66) as string[]
      doc.setFont("helvetica", "bold")
      const lignes = doc.splitTextToSize(net(valeur) || "-", 100) as string[]
      const hauteur = Math.max(libelle.length, lignes.length) * 5 + 1.5
      assurerPlace(hauteur)
      doc.setFont("helvetica", "normal").setTextColor(90).text(libelle, 20, y)
      doc.setTextColor(0).setFont("helvetica", "bold").text(lignes, 190, y, { align: "right" })
      y += hauteur
      doc.setDrawColor(225).setLineWidth(0.1).line(20, y - 3, 190, y - 3)
    }
    y += 5
  }
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(110)
  doc.text(doc.splitTextToSize(net(pied ?? t(
    "Document produit par la plateforme des cités universitaires de l'UY1.",
    "Document generated by the UY1 university residences platform.",
  )), 170), 20, H - 16)
  if (verification) {
    const qr = await qrImage(verification.url)
    if (qr) {
      const qy = H - 56
      doc.addImage(qr, "PNG", 20, qy, 34, 34)
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(0).text(t("Document signé numériquement", "Digitally signed document"), 58, qy + 5)
      doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(90)
      doc.text([
        t("Scannez ce QR code pour vérifier", "Scan this QR code to verify"),
        t("l'authenticité du document.", "the authenticity of the document."),
      ], 58, qy + 10)
      if (verification.code) doc.setFont("courier", "normal").text(verification.code, 58, qy + 18)
      if (verification.signature) doc.text(`${t("Signature :", "Signature:")} ${verification.signature.slice(0, 32)}…`, 58, qy + 23)
    }
  }
  doc.save(fichier)
}

/** Récapitulatif d'un dossier : état, logement, pièces et situation financière. */
export function recapitulatifPdf(d: DossierRecord, titre?: string, locale: Locale = "fr") {
  const { t, intl } = creerI18n(locale)
  const p = d.paiement
  const fcfa = (n: number) => `${montant(n, locale, intl)} FCFA`
  return documentPdf(`Dossier_${d.numero}.pdf`, titre ?? t("Récapitulatif du dossier de logement", "Housing application summary"), [
    { lignes: [[t("Numéro de dossier", "Application number"), d.numero], [t("Date de dépôt", "Submission date"), d.date], [t("Statut", "Status"), d.statut]] },
    {
      titre: t("Étudiant", "Student"),
      lignes: [
        [t("Nom et prénom", "Full name"), `${d.nom} ${d.prenom ?? ""}`.trim()],
        [t("Matricule", "Student ID"), d.matricule],
        [t("Établissement", "Institution"), d.faculte ?? "-"],
        [t("Niveau", "Year of study"), d.niveau ?? "-"],
        [t("Téléphone", "Phone"), d.telephone ?? "-"],
        [t("E-mail", "Email"), d.email ?? "-"],
      ],
    },
    {
      titre: t("Logement", "Housing"),
      lignes: [
        [t("Cité demandée", "Requested residence"), d.cite],
        [t("Type de chambre", "Room type"), d.typeChambre === "Commune" ? t("Collective", "Shared") : d.typeChambre],
        [t("Chambre attribuée", "Assigned room"), d.chambre
          ? `${d.chambre.numero} - ${t("Bâtiment", "Building")} ${d.chambre.batiment}, ${d.chambre.niveau}`
          : t("Aucune pour le moment", "Not yet assigned")],
      ],
    },
    { titre: t("Pièces justificatives", "Supporting documents"), lignes: d.pieces.map((x): [string, string] => [x.nom, x.statut]) },
    ...(p
      ? [{
        titre: t("Situation financière", "Financial summary"),
        lignes: [
          [t("Montant dû", "Amount due"), fcfa(p.total)],
          [t("Montant réglé", "Amount paid"), fcfa(p.paye)],
          [t("Solde restant", "Balance due"), fcfa(Math.max(0, p.total - p.paye))],
          [t("Échéance", "Due date"), p.echeance],
        ] as [string, string][],
      }]
      : []),
  ], { locale })
}

/** Reçu de paiement, vérifiable grâce à son code de validation et son QR code. */
export function recuPdf(r: {
  reference: string
  titre: string
  lignes: [string, string][]
  montant?: number
  reste?: number
  verification?: { url: string; code?: string; signature?: string }
}, locale: Locale = "fr") {
  const { t, intl } = creerI18n(locale)
  const fcfa = (n: number) => `${montant(n, locale, intl)} FCFA`
  const lignesMontant: [string, string][] = []
  if (r.montant !== undefined) lignesMontant.push([t("Montant réglé", "Amount paid"), fcfa(r.montant)])
  if (r.reste) lignesMontant.push([t("Solde restant à régler", "Balance due"), fcfa(r.reste)])
  return documentPdf(
    `Recu_${r.reference}.pdf`,
    r.titre,
    [
      { lignes: [[t("Référence du reçu", "Receipt reference"), r.reference], ...r.lignes] },
      ...(r.montant !== undefined
        ? [{ titre: t("Montant", "Amount"), lignes: lignesMontant }]
        : []),
    ],
    {
      locale,
      pied: t(
        "Reçu vérifiable en ligne sur la page « Vérifier un reçu », avec son numéro ou son code de validation.",
        'Use the receipt number or verification code on the "Verify a receipt" page.',
      ),
      verification: r.verification,
    },
  )
}

/** Procès-verbal de commission signé, avec QR code de vérification. */
export function pvPdf(pv: PvDonnees, meta: { code: string; signature: string; verificationUrl: string; signeLe?: string }, locale: Locale = "fr") {
  const { t } = creerI18n(locale)
  const sections: { titre?: string; lignes: [string, string][] }[] = [
    {
      lignes: [
        ["Session", pv.session.titre],
        [t("Identifiant", "Session ID"), pv.session.id],
        [t("Date et heure", "Date and time"), `${pv.session.date} ${t("à", "at")} ${pv.session.heure}`],
        [t("Statut", "Status"), pv.session.statut],
        ["Quorum", `${pv.session.quorum ? t("ATTEINT", "MET") : t("NON ATTEINT", "NOT MET")} (${pv.session.membresPresents}/${pv.session.membresTotaux})`],
        [t("Dossiers délibérés", "Applications reviewed"), String(pv.dossiers.length)],
        [t("Document signé le", "Document signed on"), meta.signeLe ?? "—"],
      ],
    },
    {
      titre: t("Membres de la commission", "Committee members"),
      lignes: pv.membres.map((m): [string, string] => [`${m.nom} (${m.role})`, m.presence]),
    },
    ...pv.dossiers.map((x): { titre: string; lignes: [string, string][] } => ({
      titre: `${t("Dossier", "Application")} ${x.numero}`,
      lignes: [
        [t("Étudiant", "Student"), x.nom],
        [t("Matricule", "Student ID"), x.matricule],
        [t("Établissement", "Institution"), x.faculte],
        ["Score", `${x.score}/100`],
        [t("Statut commission", "Committee status"), x.statut],
        [t("Chambre", "Room"), x.chambre ?? t("En attente", "Pending")],
        ...x.votes.map((v): [string, string] => [
          `Vote ${v.membre} (${v.role})`,
          `${v.decision} · ${v.note}/5${v.commentaire ? ` · ${v.commentaire}` : ""}`,
        ]),
      ],
    })),
  ]
  return documentPdf(
    `PV_Commission_${pv.session.id}.pdf`,
    t("Procès-verbal de la commission d'attribution des logements", "Minutes of the Housing Allocation Committee"),
    sections,
    {
      locale,
      pied: t(
        `PV signé numériquement. Vérification publique avec le code ${meta.code}.`,
        `Digitally signed minutes. Verify with code ${meta.code}. Signed data is shown in its original language.`,
      ),
      verification: { url: meta.verificationUrl, code: meta.code, signature: meta.signature },
    },
  )
}
