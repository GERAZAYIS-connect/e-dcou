"use client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { ficheLogementPdf } from "@/lib/client/pdf"
import { CAUTION, engagements, type DossierRecord } from "@/lib/types"

const oui = (v: boolean | undefined) => (v ? "OUI" : "NON")
const fr = (n: number) => n.toLocaleString("fr-FR").replace(/\s/g, ".")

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
          await ficheLogementPdf(d, tarifs).finally(() => setEnCours(false))
        }}
        className="mb-4 flex items-center gap-2 rounded-[10px] bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-brand disabled:opacity-60 print:hidden"
      >
        {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" strokeWidth={1.75} />}
        Télécharger la fiche en PDF (A4)
      </button>

      <div className="w-full overflow-x-auto print:overflow-visible">
        <article className="fiche-a4 relative mx-auto flex flex-col overflow-hidden bg-white font-sans text-black shadow-lg print:shadow-none">
          <header className="relative flex min-h-[42mm] flex-col items-center px-[36mm] text-center">
            {/* Comme sur l'imprimé officiel : blason centré en haut, intitulé dessous */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/blason-uy1.png" alt="Blason de l'Université de Yaoundé I" className="h-[24mm] w-auto" />
            <p className="mt-[3mm] text-[12.5px] font-bold leading-tight">
              Demande de chambre à la Cité Universitaire de l&apos;UY1 sous le numéro d&apos;ordre : <span className="text-[15px]">{d.ordre}</span>
            </p>
            <p className="mt-[2mm] text-[8.5px] uppercase">Année académique {d.anneeAcademique?.replace("–", "/")}</p>

            {/* Cadre de la photo d'identité 4×4 */}
            <div className="absolute right-0 top-0 flex h-[38mm] w-[32mm] items-center justify-center overflow-hidden border border-black text-center text-[8.5px] leading-tight text-neutral-500">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/${photo.fileId}`} alt={`Photo de ${nomComplet}`} className="h-full w-full object-cover" />
              ) : (
                <span>
                  Photo
                  <br />
                  4 × 4
                  <br />à coller ici
                </span>
              )}
            </div>
          </header>

          {!f ? (
            <p className="mt-[10mm] border border-neutral-300 p-4 text-center text-[11px]">
              Ce dossier a été déposé avant la mise en ligne de la fiche détaillée : seules les informations ci-dessous sont disponibles.
              <br />
              {nomComplet} · matricule {d.matricule} · {d.faculte} · {d.niveau}
            </p>
          ) : (
            <>
              <Tableau
                titre="État-civil du candidat"
                colonnes={[
                  ["Noms et prénoms", nomComplet],
                  ["Date et lieu de naissance", `${d.dateNaissance ?? "—"} à ${lieu}`],
                  ["Sexe", f.sexe],
                  ["Handicap", oui(d.handicap)],
                  ["E-mail", d.email?.toLowerCase()],
                ]}
              />
              <Tableau
                colonnes={[
                  ["Résidence actuelle", f.residenceActuelle],
                  ["Téléphone", d.telephone],
                  ["Nationalité", f.nationalite],
                  ["Région d'origine", f.regionOrigine],
                  ["Département d'origine", f.departementOrigine],
                ]}
              />
              <Tableau
                titre="Cursus scolaire"
                colonnes={[
                  ["Établissement", d.faculte],
                  ["N° matricule", d.matricule],
                  ["Niveau d'études", d.niveau],
                  ["Filière", f.filiere],
                  ["Niveau/classe reprise", f.classeReprise],
                  ["Avez-vous habité la Cité-U ?", oui(f.dejaHabite)],
                  ["La 1ère année", f.dejaHabite ? f.premiereAnnee : ""],
                  ["La dernière année", f.dejaHabite ? f.derniereAnnee : ""],
                ]}
              />
              <Tableau
                titre="Autres renseignements"
                colonnes={[
                  ["Nom du père", f.nomPere],
                  ["Profession du père", f.professionPere],
                  ["Nom de la mère", f.nomMere],
                  ["Profession de la mère", f.professionMere],
                  ["Adresse des parents", d.adresseFamille],
                  ["Correspondant à Yaoundé", f.correspondant],
                  ["Téléphone", f.telephoneCorrespondant],
                  ["Ville/Adresse", f.villeCorrespondant],
                ]}
              />
              <Tableau
                titre="Sports et arts"
                colonnes={[
                  ["Pratiquez-vous un sport ?", oui(f.sport)],
                  ["Pratiquez-vous un art ?", oui(f.art)],
                ]}
              />
              <p className="flex justify-between border-b border-neutral-300 px-1 py-[1mm] text-[9px]">
                <span>Je déclare sur l&apos;honneur que les informations saisies sont exactes.</span>
                <span className="font-bold">CONFIRMÉE</span>
              </p>

              <section className="mt-[3mm] text-[9.5px] leading-[1.32]">
                <h2 className="text-[10.5px] font-bold uppercase">Engagement</h2>
                <p className="line-clamp-1">
                  Je soussigné(e), <b>{nomComplet}</b>, né(e) le <b>{d.dateNaissance}</b> à <b>{lieu}</b>
                </p>
                <p className="line-clamp-1">
                  Téléphone : <b>{d.telephone}</b> Email : <b>{d.email?.toLowerCase()}</b>
                </p>
                <p className="line-clamp-2">
                  Établissement : <b className="uppercase">{d.faculte}</b> Filière : <b className="uppercase">{f.filiere}</b> Niveau :{" "}
                  <b>{d.niveau}</b> Matricule : <b>{d.matricule}</b>
                </p>
                <p>
                  m&apos;engage, au cas où une chambre venait à m&apos;être attribuée, à respecter scrupuleusement le Règlement Intérieur de la
                  Cité Universitaire, et notamment :
                </p>
                <ul className="list-disc pl-[5mm]">
                  <li>
                    à payer intégralement mon loyer annuel (dix (10) mois allant du 1er octobre au 31 juillet de l&apos;année académique en
                    cours) soit :
                    <ul className="list-disc pl-[5mm]">
                      <li>
                        Chambre individuelle :{" "}
                        <b>
                          {fr(loyer(tarifs.Individuelle) / 10)} Frs x 10 = {fr(loyer(tarifs.Individuelle))} Frs (loyer) + {fr(CAUTION)} Frs
                          (caution) = {fr(tarifs.Individuelle)} Frs ;
                        </b>
                      </li>
                      <li>
                        Chambre collective :{" "}
                        <b>
                          {fr(loyer(tarifs.Commune) / 10)} Frs x 10 = {fr(loyer(tarifs.Commune))} Frs (loyer) + {fr(CAUTION)} Frs (caution) ={" "}
                          {fr(tarifs.Commune)} Frs ;
                        </b>
                      </li>
                    </ul>
                  </li>
                  {engagements.map((e, i) => (
                    <li key={e} className={i === 0 ? "font-bold" : ""}>
                      {e}
                    </li>
                  ))}
                </ul>
                <p>
                  Faute pour moi d&apos;observer scrupuleusement ces points du Règlement Intérieur, j&apos;accepte que me soient appliquées les
                  sanctions prévues par ledit Règlement.
                </p>
              </section>

              {/* Le bloc de signature occupe la hauteur restante de la page */}
              <footer className="mt-[3mm] flex flex-1 flex-col justify-between text-[9.5px]">
                <div>
                  <p className="uppercase">Lu et approuvé</p>
                  <p>Signature</p>
                </div>
                <p className="text-[8px] text-neutral-600">
                  Engagement accepté en ligne le {f.engagementLe} par {nomComplet} — dossier {d.numero}.
                </p>
              </footer>
            </>
          )}
        </article>
      </div>
    </div>
  )
}
