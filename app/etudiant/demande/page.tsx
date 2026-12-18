"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Progress } from "@/components/ui/progress"
import { FileUploader } from "@/components/shared/file-uploader"
import { ActionNotification } from "@/components/shared/action-notification"
import { useDossiersStore } from "@/lib/dossier-store"
import { useCampagne, useSession } from "@/lib/client/stores"
import { errorMessage, uploadFile } from "@/lib/client/api"
import { CAUTION, DEPARTEMENTS, engagements, REGIONS } from "@/lib/types"
import { ChevronRight, ChevronLeft, Check, CheckCircle2, Loader2, Printer, Info } from "lucide-react"

const etapes = ["État-civil", "Cursus", "Famille", "Logement", "Pièces", "Engagement"]

const niveauxEtude = ["Licence 1", "Licence 2", "Licence 3", "Master 1", "Master 2", "Doctorat"]

type PieceRequise = {
  id: string
  nom: string
  description: string
  formats: string
  obligatoire: boolean
  condition?: "ancien" | "nouveau"
}

const piecesRequises: PieceRequise[] = [
  {
    id: "cni",
    nom: "Carte Nationale d'Identité",
    description: "Photocopie de la carte nationale d'identité",
    formats: ".pdf,.jpg,.jpeg,.png",
    obligatoire: true,
  },
  {
    id: "acte-naissance",
    nom: "Acte de naissance",
    description: "Une photocopie de l'acte de naissance",
    formats: ".pdf,.jpg,.jpeg,.png",
    obligatoire: true,
  },
  {
    id: "recu-droits",
    nom: "Reçu des droits universitaires (anciens)",
    description: "Photocopie du reçu des droits universitaires de l'année dernière",
    formats: ".pdf,.jpg,.jpeg,.png",
    obligatoire: false,
    condition: "ancien",
  },
  {
    id: "recu-preinscription",
    nom: "Reçu de préinscription (nouveaux)",
    description: "Photocopie du reçu des frais de préinscription",
    formats: ".pdf,.jpg,.jpeg,.png",
    obligatoire: false,
    condition: "nouveau",
  },
  {
    id: "photos-4x4",
    nom: "02 photos 4×4",
    description: "Deux photos d'identité format 4×4 cm sur fond blanc",
    formats: ".jpg,.jpeg,.png",
    obligatoire: true,
  },
]

const champ =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand"

function Champ({ label, requis, children, className = "" }: { label: string; requis?: boolean; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-muted-foreground">
        {label}
        {requis && <span className="text-brand"> *</span>}
      </span>
      {children}
    </label>
  )
}

function OuiNon({ label, valeur, onChange }: { label: string; valeur: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm">{label}</span>
      <div className="flex shrink-0 gap-1 rounded-full bg-secondary p-1">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={valeur === v}
            onClick={() => onChange(v)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              valeur === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {v ? "Oui" : "Non"}
          </button>
        ))}
      </div>
    </div>
  )
}

const vide = {
  nom: "", prenom: "", dateNaissance: "", lieuNaissance: "", sexe: "", handicap: false, email: "", telephone: "",
  residenceActuelle: "", nationalite: "Cameroun", regionOrigine: "", departementOrigine: "",
  faculte: "", matricule: "", niveau: "", filiere: "", classeReprise: "", typeEtudiant: "" as "" | "ancien" | "nouveau",
  dejaHabite: false, premiereAnnee: "", derniereAnnee: "", boursier: false,
  nomPere: "", professionPere: "", nomMere: "", professionMere: "", adresseFamille: "",
  correspondant: "", telephoneCorrespondant: "", villeCorrespondant: "Yaoundé", sport: false, art: false,
}

export default function DemandePage() {
  const { addDossier, dossiers, isLoaded } = useDossiersStore()
  const { user } = useSession()
  const campagne = useCampagne()
  const [etape, setEtape] = useState(1)
  const [f, setF] = useState(vide)
  const [typeChambre, setTypeChambre] = useState("")
  const [cite, setCite] = useState("")
  const [fichiers, setFichiers] = useState<Record<string, { nom: string; id: string }>>({})
  const [envoiPiece, setEnvoiPiece] = useState<string | null>(null)
  const [declaration, setDeclaration] = useState(false)
  const [engagement, setEngagement] = useState(false)
  const [erreur, setErreur] = useState("")
  const [envoi, setEnvoi] = useState(false)
  const [numero, setNumero] = useState("")

  const set = <K extends keyof typeof vide>(k: K, v: (typeof vide)[K]) => setF((p) => ({ ...p, [k]: v }))
  const texte = (k: keyof typeof vide, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input value={f[k] as string} onChange={(e) => set(k, e.target.value as never)} className={champ} {...props} />
  )

  // Ce que le compte sait déjà est repris ; l'étudiant complète le reste.
  useEffect(() => {
    if (user)
      setF((p) => ({
        ...p,
        nom: p.nom || user.nom, prenom: p.prenom || user.prenom, email: p.email || user.email,
        telephone: p.telephone || (user.telephone ?? ""), matricule: user.matricule ?? p.matricule,
        faculte: p.faculte, niveau: p.niveau || (user.niveau ?? ""),
      }))
  }, [user])

  const tarifs = campagne?.tarifs
  const typesChambres = tarifs
    ? [
        { type: "Commune", nom: "Chambre collective", description: "Partagée à deux", tarif: tarifs.Commune },
        { type: "Individuelle", nom: "Chambre individuelle", description: "Un seul occupant", tarif: tarifs.Individuelle },
      ]
    : []
  const pieces = piecesRequises.filter((p) => !p.condition || p.condition === f.typeEtudiant)
  const obligatoire = (p: PieceRequise) => p.obligatoire || p.condition === f.typeEtudiant

  const complet = [
    !!(f.nom && f.prenom && f.dateNaissance && f.lieuNaissance && f.sexe && f.telephone && f.email && f.residenceActuelle && f.nationalite && f.regionOrigine && (f.departementOrigine || !DEPARTEMENTS[f.regionOrigine])),
    !!(f.faculte && f.matricule && f.niveau && f.filiere && f.typeEtudiant && (!f.dejaHabite || (f.premiereAnnee && f.derniereAnnee))),
    !!(f.adresseFamille && f.correspondant && f.telephoneCorrespondant),
    !!(typeChambre && cite),
    pieces.filter(obligatoire).every((p) => fichiers[p.id]),
    declaration && engagement,
  ]

  const televerser = async (id: string, file: File) => {
    setEnvoiPiece(id)
    setErreur("")
    try {
      const x = await uploadFile(file)
      setFichiers((p) => ({ ...p, [id]: { nom: x.nom, id: x.id } }))
    } catch (e) {
      setErreur(errorMessage(e))
    }
    setEnvoiPiece(null)
  }

  const soumettre = async () => {
    setEnvoi(true)
    setErreur("")
    try {
      const [a, m, j] = f.dateNaissance.split("-")
      const { nom, prenom, lieuNaissance, handicap, email, telephone, faculte, matricule, niveau, typeEtudiant, boursier, adresseFamille, dateNaissance: _d, ...fiche } = f
      const cree = await addDossier({
        nom, prenom, lieuNaissance, handicap, email, telephone, faculte, matricule, niveau, boursier, adresseFamille,
        dateNaissance: `${j}/${m}/${a}`,
        typeEtudiant: typeEtudiant || undefined,
        cite,
        typeChambre,
        fiche: { ...fiche, declaration, engagement } as never,
        pieces: pieces.filter((p) => fichiers[p.id]).map((p) => ({ nom: p.nom, statut: "En attente" as const, fichier: fichiers[p.id].nom, fileId: fichiers[p.id].id })),
      })
      setNumero(cree.numero)
    } catch (e) {
      setErreur(errorMessage(e))
    }
    setEnvoi(false)
  }

  const cadre = (titre: string, sousTitre: string, contenu: ReactNode) => (
    <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5">
      <div>
        <h2 className="font-heading text-2xl font-medium leading-tight">{titre}</h2>
        <p className="text-xs text-muted-foreground">{sousTitre}</p>
      </div>
      {contenu}
    </section>
  )

  if (numero) {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title="Demande enregistrée" />
        <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 py-10 text-center lg:px-8">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <CheckCircle2 className="h-10 w-10" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="font-heading text-3xl font-medium">Votre demande est déposée</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Dossier <span className="font-semibold text-foreground">{numero}</span>. Vous serez notifié à chaque étape de son examen.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2.5">
            <Link href="/etudiant/fiche" className="flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground">
              <Printer className="h-4 w-4" strokeWidth={1.75} />
              Télécharger ma fiche de logement (PDF)
            </Link>
            <Link href="/etudiant/dossier" className="flex items-center justify-center gap-2 rounded-full border border-border py-3 text-sm font-medium hover:bg-accent">
              Suivre mon dossier
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const bloque =
    campagne && !campagne.depotOuvert
      ? { message: "Dépôt des dossiers fermé", detail: `La campagne ${campagne.annee} n'accepte pas de nouvelles demandes actuellement (période : ${campagne.dateDebut} – ${campagne.dateFin}).` }
      : isLoaded && dossiers.some((d) => d.statut !== "Refusé")
        ? { message: "Vous avez déjà une demande en cours", detail: "Une seule demande est acceptée par campagne. Suivez-la depuis « Dossier »." }
        : null

  if (bloque) {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title="Nouvelle demande" />
        <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-8 lg:px-8">
          <ActionNotification type="info" message={bloque.message} detail={bloque.detail} />
          <Link href="/etudiant/dossier" className="flex items-center justify-center rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground">
            Ouvrir mon dossier
          </Link>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Demande de chambre" />

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>
              Étape {etape} sur {etapes.length} : {etapes[etape - 1]}
            </span>
            <span>Année {campagne?.annee ?? ""}</span>
          </div>
          <Progress value={(etape / etapes.length) * 100} className="h-1.5" />
        </div>

        {etape === 1 &&
          cadre("État-civil du candidat", "Tel qu'il figure sur votre acte de naissance.", (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Champ label="Nom(s)" requis>{texte("nom")}</Champ>
              <Champ label="Prénom(s)" requis>{texte("prenom")}</Champ>
              <Champ label="Date de naissance" requis>{texte("dateNaissance", { type: "date" })}</Champ>
              <Champ label="Lieu de naissance" requis>{texte("lieuNaissance")}</Champ>
              <Champ label="Sexe" requis>
                <select value={f.sexe} onChange={(e) => set("sexe", e.target.value)} className={champ}>
                  <option value="">Choisir…</option>
                  <option value="MASCULIN">Masculin</option>
                  <option value="FÉMININ">Féminin</option>
                </select>
              </Champ>
              <Champ label="Nationalité" requis>{texte("nationalite")}</Champ>
              <Champ label="Téléphone" requis>{texte("telephone", { type: "tel", inputMode: "tel" })}</Champ>
              <Champ label="E-mail" requis>{texte("email", { type: "email" })}</Champ>
              <Champ label="Région d'origine" requis>
                <select
                  value={f.regionOrigine}
                  onChange={(e) => setF((p) => ({ ...p, regionOrigine: e.target.value, departementOrigine: "" }))}
                  className={champ}
                >
                  <option value="">Choisir…</option>
                  {[...REGIONS, "Hors Cameroun"].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </Champ>
              <Champ label="Département d'origine" requis={!!DEPARTEMENTS[f.regionOrigine]}>
                <select
                  value={f.departementOrigine}
                  onChange={(e) => set("departementOrigine", e.target.value)}
                  disabled={!DEPARTEMENTS[f.regionOrigine]}
                  className={`${champ} disabled:opacity-50`}
                >
                  <option value="">{f.regionOrigine === "Hors Cameroun" ? "Sans objet" : f.regionOrigine ? "Choisir…" : "Choisissez d'abord la région"}</option>
                  {(DEPARTEMENTS[f.regionOrigine] ?? []).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Champ>
              <Champ label="Résidence actuelle" requis className="sm:col-span-2">
                {texte("residenceActuelle", { placeholder: "Quartier, ville, ou « Cité U »" })}
              </Champ>
              <div className="sm:col-span-2">
                <OuiNon label="Êtes-vous en situation de handicap ?" valeur={f.handicap} onChange={(v) => set("handicap", v)} />
              </div>
            </div>
          ))}

        {etape === 2 &&
          cadre("Cursus scolaire", "Votre établissement et votre parcours en cité.", (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Champ label="Établissement (faculté ou école)" requis className="sm:col-span-2">
                <select value={f.faculte} onChange={(e) => set("faculte", e.target.value)} className={champ}>
                  <option value="">Choisir…</option>
                  {(campagne?.etablissements ?? []).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Champ>
              <Champ label="N° matricule" requis>{texte("matricule", { readOnly: !!user?.matricule })}</Champ>
              <Champ label="Niveau d'études" requis>
                <select value={f.niveau} onChange={(e) => set("niveau", e.target.value)} className={champ}>
                  <option value="">Choisir…</option>
                  {niveauxEtude.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </Champ>
              <Champ label="Filière" requis>{texte("filiere", { placeholder: "Ex. Biochimie" })}</Champ>
              <Champ label="Niveau ou classe reprise">{texte("classeReprise", { placeholder: "Si vous redoublez" })}</Champ>
              <Champ label="Votre inscription cette année" requis className="sm:col-span-2">
                <select value={f.typeEtudiant} onChange={(e) => set("typeEtudiant", e.target.value as never)} className={champ}>
                  <option value="">Choisir…</option>
                  <option value="nouveau">Nouvel étudiant (préinscription)</option>
                  <option value="ancien">Ancien étudiant (droits universitaires payés l&apos;an dernier)</option>
                </select>
              </Champ>
              <div className="sm:col-span-2 flex flex-col gap-3">
                <OuiNon label="Avez-vous déjà habité la Cité-U ?" valeur={f.dejaHabite} onChange={(v) => set("dejaHabite", v)} />
                {f.dejaHabite && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Champ label="La 1ère année" requis>{texte("premiereAnnee", { inputMode: "numeric", maxLength: 4, placeholder: "2024" })}</Champ>
                    <Champ label="La dernière année" requis>{texte("derniereAnnee", { inputMode: "numeric", maxLength: 4, placeholder: "2026" })}</Champ>
                  </div>
                )}
                <OuiNon label="Êtes-vous boursier ?" valeur={f.boursier} onChange={(v) => set("boursier", v)} />
              </div>
            </div>
          ))}

        {etape === 3 &&
          cadre("Autres renseignements", "Vos parents, votre correspondant à Yaoundé, vos activités.", (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Champ label="Nom du père">{texte("nomPere")}</Champ>
              <Champ label="Profession du père">{texte("professionPere")}</Champ>
              <Champ label="Nom de la mère">{texte("nomMere")}</Champ>
              <Champ label="Profession de la mère">{texte("professionMere")}</Champ>
              <Champ label="Adresse des parents (ville, quartier)" requis className="sm:col-span-2">{texte("adresseFamille")}</Champ>
              <Champ label="Correspondant à Yaoundé" requis>{texte("correspondant")}</Champ>
              <Champ label="Téléphone du correspondant" requis>{texte("telephoneCorrespondant", { type: "tel", inputMode: "tel" })}</Champ>
              <Champ label="Ville ou adresse du correspondant" className="sm:col-span-2">{texte("villeCorrespondant")}</Champ>
              <div className="sm:col-span-2 flex flex-col gap-3 border-t border-border pt-4">
                <OuiNon label="Pratiquez-vous un sport ?" valeur={f.sport} onChange={(v) => set("sport", v)} />
                <OuiNon label="Pratiquez-vous un art ?" valeur={f.art} onChange={(v) => set("art", v)} />
              </div>
            </div>
          ))}

        {etape === 4 &&
          cadre("Logement souhaité", "Le montant annuel comprend dix mois de loyer et la caution.", (
            <div className="flex flex-col gap-3">
              {typesChambres.map((tc) => (
                <button
                  key={tc.type}
                  type="button"
                  aria-pressed={typeChambre === tc.type}
                  onClick={() => setTypeChambre(tc.type)}
                  className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-colors ${
                    typeChambre === tc.type ? "border-brand bg-brand-soft" : "border-border hover:bg-accent"
                  }`}
                >
                  <span className="flex flex-col">
                    <span className="text-sm font-medium">{tc.nom}</span>
                    <span className="text-xs text-muted-foreground">
                      {tc.description} · {((tc.tarif - CAUTION) / 10).toLocaleString("fr-FR")} F × 10 mois + {CAUTION.toLocaleString("fr-FR")} F de caution
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold">{tc.tarif.toLocaleString("fr-FR")} F</span>
                </button>
              ))}
              <Champ label="Cité souhaitée" requis>
                <select value={cite} onChange={(e) => setCite(e.target.value)} className={champ}>
                  <option value="">Choisir une cité…</option>
                  {(campagne?.cites ?? []).map((c) => (
                    <option key={c.nom} value={c.nom}>
                      {c.nom} ({c.places} lits libres, bâtiments {c.batiments.join(", ")})
                    </option>
                  ))}
                </select>
              </Champ>
            </div>
          ))}

        {etape === 5 &&
          cadre("Pièces justificatives", "Photo ou PDF. La fiche de logement, elle, est produite pour vous à la fin.", (
            <div className="flex flex-col gap-3">
              {pieces.map((p) => (
                <FileUploader
                  key={p.id}
                  id={p.id}
                  label={p.nom}
                  description={p.description}
                  accept={p.formats}
                  maxSizeText="10 Mo"
                  obligatoire={!!obligatoire(p)}
                  fileName={fichiers[p.id]?.nom ?? null}
                  isUploading={envoiPiece === p.id}
                  onUpload={(file) => televerser(p.id, file)}
                  onRemove={() => setFichiers(({ [p.id]: _, ...reste }) => reste)}
                />
              ))}
            </div>
          ))}

        {etape === 6 &&
          cadre("Engagement", "À lire avant d'envoyer : il figure sur votre fiche de logement.", (
            <div className="flex flex-col gap-4">
              <div className="max-h-72 overflow-y-auto rounded-2xl bg-secondary p-4 text-sm leading-relaxed">
                <p>
                  Je soussigné, <b>{f.nom} {f.prenom}</b>, matricule <b>{f.matricule}</b>, m&apos;engage, au cas où une chambre venait à
                  m&apos;être attribuée, à respecter scrupuleusement le Règlement Intérieur de la Cité Universitaire, et notamment :
                </p>
                <ul className="mt-2 list-disc pl-5">
                  <li>
                    à payer intégralement mon loyer annuel (dix mois, du 1er octobre au 31 juillet), soit{" "}
                    {tarifs?.Individuelle.toLocaleString("fr-FR")} F pour une chambre individuelle ou {tarifs?.Commune.toLocaleString("fr-FR")} F
                    pour une chambre collective, caution de {CAUTION.toLocaleString("fr-FR")} F comprise ;
                  </li>
                  {engagements.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
                <p className="mt-2">
                  Faute pour moi d&apos;observer scrupuleusement ces points, j&apos;accepte que me soient appliquées les sanctions prévues par ledit
                  Règlement.
                </p>
              </div>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
                Je déclare sur l&apos;honneur que les informations saisies sont exactes.
              </label>
              <label className="flex items-start gap-3 text-sm font-medium">
                <input type="checkbox" checked={engagement} onChange={(e) => setEngagement(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
                Lu et approuvé : je m&apos;engage à respecter le Règlement Intérieur.
              </label>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                Demande pour une {typeChambre === "Individuelle" ? "chambre individuelle" : "chambre collective"}, {cite}, avec{" "}
                {Object.keys(fichiers).length} pièce(s) jointe(s).
              </p>
            </div>
          ))}

        {erreur && <ActionNotification type="error" message={erreur} onDismiss={() => setErreur("")} />}
        {!complet[etape - 1] && (
          <p className="text-center text-xs text-muted-foreground">Renseignez les champs marqués d&apos;un astérisque pour continuer.</p>
        )}

        <div className="flex items-center gap-3">
          {etape > 1 && (
            <button onClick={() => setEtape(etape - 1)} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-border py-3 text-sm font-medium hover:bg-accent">
              <ChevronLeft className="h-4 w-4" strokeWidth={2} />
              Précédent
            </button>
          )}
          {etape < etapes.length ? (
            <button
              onClick={() => setEtape(etape + 1)}
              disabled={!complet[etape - 1]}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Suivant
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </button>
          ) : (
            <button
              onClick={soumettre}
              disabled={envoi || !complet.every(Boolean)}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-brand py-3 text-sm font-semibold text-brand-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2.5} />}
              Envoyer ma demande
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
