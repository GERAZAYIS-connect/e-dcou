"use client"

import { useI18n } from "@/lib/i18n/client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { ficheLogementPdf } from "@/lib/client/pdf"
import { CAUTION, type DossierRecord } from "@/lib/types"
import { engagementsLogement } from "./fiche-logement-text"

function Tableau({ titre, colonnes }: { titre?: string; colonnes: [string, string | undefined][] }) {
  return (
    <section className={titre ? "mt-[3mm]" : ""}>
      {titre && <h2 className="text-[10.5px] font-bold uppercase">{titre}</h2>}
      <table className="w-full table-fixed border-collapse text-left text-[9px] leading-[1.25]">
        <thead>
          <tr className="border-b border-neutral-300">
            {colonnes.map(([label]) => (
              <th key={label} className="px-1 py-[1mm] align-bottom font-bold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-neutral-300">
            {colonnes.map(([label, valeur]) => (
              // Deux lignes au plus par cellule : la fiche doit tenir sur une page quelle que soit la saisie.
              <td key={label} className="px-1 py-[1mm] align-top uppercase">
                <span className="line-clamp-2 break-words">{valeur || "—"}</span>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </section>
  )
}

/**
 * Fiche de logement officielle, aux rubriques de l'imprimé de la DCOU.
 * Mise en page en millimètres : la feuille mesure exactement la zone imprimable d'un A4 (marges de 10 mm).
 */
export function FicheLogement({ dossier: d, tarifs }: { dossier: DossierRecord; tarifs: { Commune: number; Individuelle: number } }) {
  const { t, s, locale, intl } = useI18n()
  const oui = (v?: boolean) => v ? t("OUI", "YES") : t("NON", "NO")
  const montant = (n: number) => locale === "fr" ? n.toLocaleString("fr-FR").replace(/\s/g, ".") : n.toLocaleString(intl)
  const f = d.fiche
  const nomComplet = `${d.nom} ${d.prenom ?? ""}`.trim().toUpperCase()
  const lieu = d.lieuNaissance?.toUpperCase() ?? "—"
  const loyer = (total: number) => Math.max(0, total - CAUTION)
  // La photo d'identité jointe au dossier est reprise dans le cadre si c'est une image.
  const [enCours, setEnCours] = useState(false)
  const photo = d.pieces.find((p) => /photo/i.test(p.nom) && p.fileId && /\.(jpe?g|png)$/i.test(p.fichier ?? ""))

  return (
    <div className="flex flex-col items-center bg-neutral-100 px-2 py-4 print:block print:bg-white print:p-0">
      <button
        disabled={enCours}
        onClick={async () => {
          setEnCours(true)
          await ficheLogementPdf(d, tarifs, locale).finally(() => setEnCours(false))
        }}
        className="mb-4 flex items-center gap-2 rounded-[10px] bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-brand disabled:opacity-60 print:hidden"
      >
        {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" strokeWidth={1.75} />}
        {t("Télécharger la fiche en PDF (A4)", "Download housing form (A4 PDF)")}
      </button>

      <div className="w-full overflow-x-auto print:overflow-visible">
        <article className="fiche-a4 relative mx-auto flex flex-col overflow-hidden bg-white font-sans text-black shadow-lg print:shadow-none">
          <header className="relative flex min-h-[42mm] flex-col items-center px-[36mm] text-center">
            {/* Comme sur l'imprimé officiel : blason centré en haut, intitulé dessous */}
            { }
            <img src="/blason-uy1.png" alt={t("Blason de l'Université de Yaoundé I", "University of Yaoundé I coat of arms")} className="h-[24mm] w-auto" />
            <p className="mt-[3mm] text-[12.5px] font-bold leading-tight">
              {t("Demande de chambre à la Cité Universitaire de l'UY1 sous le numéro d'ordre : ", "Application for a room in a UY1 university residence, sequence number: ")}<span className="text-[15px]">{d.ordre}</span>
            </p>
            <p className="mt-[2mm] text-[8.5px] uppercase">{t("Année académique ", "Academic year ")}{d.anneeAcademique?.replace("–", "/")}</p>

            {/* Cadre de la photo d'identité 4×4 */}
            <div className="absolute right-0 top-0 flex h-[38mm] w-[32mm] items-center justify-center overflow-hidden border border-black text-center text-[8.5px] leading-tight text-neutral-500">
              {photo ? (
                 
                <img src={`/api/files/${photo.fileId}`} alt={t(`Photo de ${nomComplet}`, `Photo of ${nomComplet}`)} className="h-full w-full object-cover" />
              ) : (
                <span>
                  Photo
                  <br />
                  4 × 4
                  <br />{t("à coller ici", "attach here")}
                </span>
              )}
            </div>
          </header>

          {!f ? (
            <p className="mt-[10mm] border border-neutral-300 p-4 text-center text-[11px]">
              {t("Ce dossier a été déposé avant la mise en ligne de la fiche détaillée : seules les informations ci-dessous sont disponibles.", "This application was submitted before the detailed form was available. Only the information below is available.")}
              <br />
              {nomComplet}{t(" · matricule ", " · student ID ")}{d.matricule} · {d.faculte} · {d.niveau}
            </p>
          ) : (
            <>
              <Tableau
                titre={t("État-civil du candidat", "Applicant's personal details")}
                colonnes={[
                  [t("Noms et prénoms", "Full name"), nomComplet],
                  [t("Date et lieu de naissance", "Date and place of birth"), t(`${d.dateNaissance ?? "—"} à ${lieu}`, `${d.dateNaissance ?? "—"} in ${lieu}`)],
                  [t("Sexe", "Sex"), f.sexe && s(f.sexe)],
                  [t("Handicap", "Disability"), oui(d.handicap)],
                  [t("E-mail", "Email"), d.email?.toLowerCase()],
                ]}
              />
              <Tableau
                colonnes={[
                  [t("Résidence actuelle", "Current address"), f.residenceActuelle],
                  [t("Téléphone", "Phone"), d.telephone],
                  [t("Nationalité", "Nationality"), f.nationalite === "Cameroun" ? t("Cameroun", "Cameroon") : f.nationalite],
                  [t("Région d'origine", "Region of origin"), f.regionOrigine],
                  [t("Département d'origine", "Division of origin"), f.departementOrigine],
                ]}
              />
              <Tableau
                titre={t("Cursus scolaire", "Academic history")}
                colonnes={[
                  [t("Établissement", "Institution"), d.faculte],
                  [t("N° matricule", "Student ID number"), d.matricule],
                  [t("Niveau d'études", "Year of study"), d.niveau],
                  [t("Filière", "Programme"), f.filiere],
                  [t("Niveau/classe reprise", "Year or class being repeated"), f.classeReprise],
                  [t("Avez-vous habité la Cité-U ?", "Previously lived in a university residence?"), oui(f.dejaHabite)],
                  [t("La 1ère année", "First year"), f.dejaHabite ? f.premiereAnnee : ""],
                  [t("La dernière année", "Last year"), f.dejaHabite ? f.derniereAnnee : ""],
                ]}
              />
              <Tableau
                titre={t("Autres renseignements", "Additional information")}
                colonnes={[
                  [t("Nom du père", "Father's name"), f.nomPere],
                  [t("Profession du père", "Father's occupation"), f.professionPere],
                  [t("Nom de la mère", "Mother's name"), f.nomMere],
                  [t("Profession de la mère", "Mother's occupation"), f.professionMere],
                  [t("Adresse des parents", "Parents' address"), d.adresseFamille],
                  [t("Correspondant à Yaoundé", "Contact in Yaoundé"), f.correspondant],
                  [t("Téléphone", "Phone"), f.telephoneCorrespondant],
                  [t("Ville/Adresse", "City / address"), f.villeCorrespondant],
                ]}
              />
              <Tableau
                titre={t("Sports et arts", "Sports and arts")}
                colonnes={[
                  [t("Pratiquez-vous un sport ?", "Do you play any sports?"), oui(f.sport)],
                  [t("Pratiquez-vous un art ?", "Do you practise any arts?"), oui(f.art)],
                ]}
              />
              <p className="flex justify-between border-b border-neutral-300 px-1 py-[1mm] text-[9px]">
                <span>{t("Je déclare sur l'honneur que les informations saisies sont exactes.", "I declare that the information I provided is accurate.")}</span>
                <span className="font-bold">{t("CONFIRMÉE", "CONFIRMED")}</span>
              </p>

              <section className="mt-[3mm] text-[9.5px] leading-[1.32]">
                <h2 className="text-[10.5px] font-bold uppercase">{t("Engagement", "Declaration")}</h2>
                <p className="line-clamp-1">
                  {t("Je soussigné(e), ", "I, the undersigned, ")}<b>{nomComplet}</b>{t(", né(e) le ", ", born on ")}<b>{d.dateNaissance}</b>{t(" à ", " in ")}<b>{lieu}</b>
                </p>
                <p className="line-clamp-1">
                  {t("Téléphone : ", "Phone: ")}<b>{d.telephone}</b>{t(" Email : ", " Email: ")}<b>{d.email?.toLowerCase()}</b>
                </p>
                <p className="line-clamp-2">
                  {t("Établissement : ", "Institution: ")}<b className="uppercase">{d.faculte}</b>{t(" Filière : ", " Programme: ")}<b className="uppercase">{f.filiere}</b>{t(" Niveau :", " Year of study:")}{" "}
                  <b>{d.niveau}</b>{t(" Matricule : ", " Student ID: ")}<b>{d.matricule}</b>
                </p>
                <p>
                  {t("m'engage, au cas où une chambre venait à m'être attribuée, à respecter scrupuleusement le Règlement Intérieur de la Cité Universitaire, et notamment :", "agree to follow the university residence rules if I am assigned a room. In particular, I agree to:")}
                </p>
                <ul className="list-disc pl-[5mm]">
                  <li>
                    {t("à payer intégralement mon loyer annuel (dix (10) mois allant du 1er octobre au 31 juillet de l'année académique en cours) soit :", "pay my annual rent in full (ten months, from 1 October to 31 July of the current academic year):")}
                    <ul className="list-disc pl-[5mm]">
                      <li>
                        {t("Chambre individuelle :", "Single room:")}{" "}
                        <b>
                          {montant(loyer(tarifs.Individuelle) / 10)}{t(" Frs x 10 = ", " FCFA × 10 = ")}{montant(loyer(tarifs.Individuelle))}{t(" Frs (loyer) + ", " FCFA (rent) + ")}{montant(CAUTION)}{t(" Frs (caution) = ", " FCFA (deposit) = ")}{montant(tarifs.Individuelle)}{t(" Frs ;", " FCFA;")}
                        </b>
                      </li>
                      <li>
                        {t("Chambre collective :", "Shared room:")}{" "}
                        <b>
                          {montant(loyer(tarifs.Commune) / 10)}{t(" Frs x 10 = ", " FCFA × 10 = ")}{montant(loyer(tarifs.Commune))}{t(" Frs (loyer) + ", " FCFA (rent) + ")}{montant(CAUTION)}{t(" Frs (caution) =", " FCFA (deposit) =")}{" "}
                          {montant(tarifs.Commune)}{t(" Frs ;", " FCFA;")}
                        </b>
                      </li>
                    </ul>
                  </li>
                  {engagementsLogement(t).map(({ key, label }, i) => (
                    <li key={key} className={i === 0 ? "font-bold" : ""}>
                      {label}
                    </li>
                  ))}
                </ul>
                <p>
                  {t("Faute pour moi d'observer scrupuleusement ces points du Règlement Intérieur, j'accepte que me soient appliquées les sanctions prévues par ledit Règlement.", "If I fail to follow these rules, I accept the penalties set out in them.")}
                </p>
              </section>

              {/* Le bloc de signature occupe la hauteur restante de la page */}
              <footer className="mt-[3mm] flex flex-1 flex-col justify-between text-[9.5px]">
                <div>
                  <p className="uppercase">{t("Lu et approuvé", "Read and agreed")}</p>
                  <p>Signature</p>
                </div>
                <p className="text-[8px] text-neutral-600">
                  {t("Engagement accepté en ligne le ", "Declaration agreed online on ")}{f.engagementLe}{t(" par ", " by ")}{nomComplet}{t(" — dossier ", " — application ")}{d.numero}.
                </p>
              </footer>
            </>
          )}
        </article>
      </div>
    </div>
  )
}
