"use client"

import { useI18n } from "@/lib/i18n/client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Progress } from "@/components/ui/progress"
import { FileUploader } from "@/components/shared/file-uploader"
import { engagementsLogement } from "@/components/shared/fiche-logement-text"
import { TAILLE_MIN_PHOTO_IDENTITE } from "@/components/shared/camera-capture-image"
import { ActionNotification } from "@/components/shared/action-notification"
import { useDossiersStore } from "@/lib/dossier-store"
import { useCampagne, useSession } from "@/lib/client/stores"
import { api, uploadFile } from "@/lib/client/api"
import { CAUTION, DEPARTEMENTS, REGIONS, type OcrExtraction } from "@/lib/types"
import { ageDansLimites, ageRevolu, messageLimiteAge, parseDateNaissance } from "@/lib/age"
import { ChevronRight, ChevronLeft, Check, CheckCircle2, Loader2, Printer, Info } from "lucide-react"
import { dateEtudiant, erreurEtudiant, libelleEtudiant, messageEtudiant } from "../presentation"

const niveauxEtude = ["Licence 1", "Licence 2", "Licence 3", "Master 1", "Master 2", "Doctorat"]

type PieceRequise = {
  id: string
  nom: string
  description: string
  descriptionEn: string
  formats: string
  obligatoire: boolean
  condition?: "ancien" | "nouveau"
}

const piecesRequises: PieceRequise[] = [
  {
    id: "cni",
    nom: "Carte Nationale d'Identité",
    description: "Photocopie de la carte nationale d'identité",
    descriptionEn: "Copy of your national identity card",
    formats: "PDF, JPG, PNG",
    obligatoire: true,
  },
  {
    id: "acte-naissance",
    nom: "Acte de naissance",
    description: "Une photocopie de l'acte de naissance",
    descriptionEn: "Copy of your birth certificate",
    formats: "PDF, JPG, PNG",
    obligatoire: true,
  },
  {
    id: "recu-droits",
    nom: "Reçu des droits universitaires (anciens)",
    description: "Photocopie du reçu des droits universitaires de l'année dernière",
    descriptionEn: "Copy of last year's university fee receipt",
    formats: "PDF, JPG, PNG",
    obligatoire: false,
    condition: "ancien",
  },
  {
    id: "recu-preinscription",
    nom: "Reçu de préinscription (nouveaux)",
    description: "Photocopie du reçu des frais de préinscription",
    descriptionEn: "Copy of your pre-registration fee receipt",
    formats: "PDF, JPG, PNG",
    obligatoire: false,
    condition: "nouveau",
  },
  {
    id: "photos-4x4",
    nom: "02 photos 4×4",
    description: `Joignez une seule photo numérique pour les deux exemplaires papier de 4 × 4 cm. Image carrée JPG ou PNG d’au moins ${TAILLE_MIN_PHOTO_IDENTITE} × ${TAILLE_MIN_PHOTO_IDENTITE} px : de face, sur fond clair uniforme, avec un bon éclairage.`,
    descriptionEn: `Upload one digital photo for both 4 × 4 cm printed copies. Use a square JPG or PNG at least ${TAILLE_MIN_PHOTO_IDENTITE} × ${TAILLE_MIN_PHOTO_IDENTITE} px. Face the camera and use a plain, light background with good lighting.`,
    formats: "JPG, PNG",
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
  const { t } = useI18n()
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
            {v ? t("Oui", "Yes") : t("Non", "No")}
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

const champsOcr = [
  ["nom", "Nom(s)", "Surname(s)"],
  ["prenom", "Prénom(s)", "Given name(s)"],
  ["dateNaissance", "Date de naissance", "Date of birth"],
  ["lieuNaissance", "Lieu de naissance", "Place of birth"],
  ["email", "E-mail", "Email"],
  ["telephone", "Téléphone", "Phone"],
] as const
type ChampOcr = (typeof champsOcr)[number][0]

function dateDuJourDouala() {
  const parties = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date())
  return ["year", "month", "day"].map((type) => parties.find((partie) => partie.type === type)?.value).join("-")
}

function valeurOcr(champ: ChampOcr, brut: unknown, aujourdhui: string) {
  if (typeof brut !== "string") return ""
  const valeur = brut.trim()
  if (!valeur || /\p{Cc}/u.test(valeur)) return ""
  if (champ === "dateNaissance") {
    const date = parseDateNaissance(valeur)
    if (!date) return ""
    const iso = `${String(date.y).padStart(4, "0")}-${String(date.m).padStart(2, "0")}-${String(date.d).padStart(2, "0")}`
    return iso <= aujourdhui ? iso : ""
  }
  if (champ === "email") return valeur.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur) ? valeur : ""
  if (champ === "telephone") {
    const longueur = valeur.replace(/\D/g, "").length
    return valeur.length <= 30 && /^\+?[\d ()-]+$/.test(valeur) && longueur >= 8 && longueur <= 15 ? valeur : ""
  }
  return valeur.length <= 120 && /\p{L}/u.test(valeur) ? valeur : ""
}

export default function DemandePage() {
  const { t, s, locale, intl } = useI18n()
  const etapes = [
    t("État-civil", "Personal details"), t("Cursus", "Education"), t("Famille", "Family"),
    t("Logement", "Housing"), t("Pièces", "Documents"), t("Engagement", "Declaration"),
  ]
  const formatNombre = t("fr-FR", intl)
  const { addDossier, dossiers, isLoaded } = useDossiersStore()
  const { user } = useSession()
  const campagne = useCampagne()
  const [etape, setEtape] = useState(1)
  const [f, setF] = useState(vide)
  const [typeChambre, setTypeChambre] = useState("")
  const [cite, setCite] = useState("")
  const [fichiers, setFichiers] = useState<Record<string, { nom: string; id: string; avertissement?: string }>>({})
  const [envoisPieces, setEnvoisPieces] = useState<Record<string, boolean>>({})
  const [erreursPieces, setErreursPieces] = useState<Record<string, string>>({})
  const [envoiOcr, setEnvoiOcr] = useState(false)
  const [erreurOcr, setErreurOcr] = useState("")
  const [lectureOcr, setLectureOcr] = useState<OcrExtraction | null>(null)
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
        { type: "Commune", nom: t("Chambre collective", "Shared room"), description: t("Partagée à deux", "For two occupants"), tarif: tarifs.Commune },
        { type: "Individuelle", nom: t("Chambre individuelle", "Single room"), description: t("Un seul occupant", "For one occupant"), tarif: tarifs.Individuelle },
      ]
    : []
  const pieces = piecesRequises.filter((p) => !p.condition || p.condition === f.typeEtudiant)
  const obligatoire = (p: PieceRequise) => p.obligatoire || p.condition === f.typeEtudiant
  const ageMin = campagne?.ageMin ?? 16
  const ageMax = campagne?.ageMax ?? 30
  const dateCompte = user?.dateNaissance?.slice(0, 10) ?? ""
  const dateNaissance = dateCompte || f.dateNaissance
  const aujourdhui = dateDuJourDouala()
  const ageCandidat = ageRevolu(dateNaissance, aujourdhui)
  const ageOk = ageCandidat !== null && ageDansLimites(ageCandidat, ageMin, ageMax)
  const valeursCompte: Partial<Record<ChampOcr, string>> = {
    nom: user?.nom, prenom: user?.prenom, dateNaissance: dateCompte, email: user?.email, telephone: user?.telephone,
  }
  const confianceOcr = typeof lectureOcr?.confidence === "number" && Number.isFinite(lectureOcr.confidence) && lectureOcr.confidence > 0
  const propositionsOcr = confianceOcr && lectureOcr ? champsOcr.flatMap(([cle, fr, en]) => {
    const valeur = valeurOcr(cle, lectureOcr[cle], aujourdhui)
    return valeur && !f[cle].trim() && !valeursCompte[cle] ? [{ cle, label: t(fr, en), valeur }] : []
  }) : []

  const complet = [
    !!(f.nom && f.prenom && dateNaissance && ageOk && f.lieuNaissance && f.sexe && f.telephone && f.email && f.residenceActuelle && f.nationalite && f.regionOrigine && (f.departementOrigine || !DEPARTEMENTS[f.regionOrigine])),
    !!(f.faculte && f.matricule && f.niveau && f.filiere && f.typeEtudiant && (!f.dejaHabite || (f.premiereAnnee && f.derniereAnnee))),
    !!(f.adresseFamille && f.correspondant && f.telephoneCorrespondant),
    !!(typeChambre && cite),
    pieces.every((p) => !envoisPieces[p.id] && (!obligatoire(p) || fichiers[p.id])),
    declaration && engagement,
  ]

  const televerser = async (id: string, file: File) => {
    setEnvoisPieces((p) => ({ ...p, [id]: true }))
    setErreursPieces((p) => ({ ...p, [id]: "" }))
    try {
      const x = id === "photos-4x4" ? await uploadFile(file, { usage: "photo-identite" }) : await uploadFile(file)
      setFichiers((p) => ({ ...p, [id]: x }))
    } catch (e) {
      setErreursPieces((p) => ({ ...p, [id]: erreurEtudiant(e, t) }))
    } finally {
      setEnvoisPieces((p) => ({ ...p, [id]: false }))
    }
  }

  const lireDocument = async (file: File) => {
    setEnvoiOcr(true)
    setErreurOcr("")
    setLectureOcr(null)
    const body = new FormData()
    body.append("file", file)
    try {
      const resultat = await api<OcrExtraction>("/ocr", { method: "POST", body })
      if (resultat) setLectureOcr(resultat)
      else setErreurOcr(t("Aucun texte n’a pu être extrait. Vous pouvez remplir les champs manuellement.", "No text could be extracted. You can fill in the fields yourself."))
    } catch (e) {
      setErreurOcr(erreurEtudiant(e, t))
    } finally {
      setEnvoiOcr(false)
    }
  }

  const appliquerPropositionsOcr = () => {
    setF((p) => {
      const suivant = { ...p }
      for (const { cle, valeur } of propositionsOcr) {
        if (!p[cle].trim() && !valeursCompte[cle]) suivant[cle] = valeur
      }
      return suivant
    })
    setLectureOcr(null)
  }

  const soumettre = async () => {
    setEnvoi(true)
    setErreur("")
    try {
      const [a, m, j] = dateNaissance.split("-")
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
      setErreur(erreurEtudiant(e, t))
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
        <MobileTopBar title={t("Demande enregistrée", "Application submitted")} />
        <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 py-10 text-center lg:px-8">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand text-brand-foreground">
            <CheckCircle2 className="h-10 w-10" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="font-heading text-3xl font-medium">{t("Votre demande est déposée", "Your application has been submitted")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Dossier ", "Application ")}<span className="font-semibold text-foreground">{numero}</span>{t(". Vous serez notifié à chaque étape de son examen.", ". We'll notify you at each stage of the review.")}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2.5">
            <Link href="/etudiant/fiche" className="flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground">
              <Printer className="h-4 w-4" strokeWidth={1.75} />
              {t("Télécharger ma fiche de logement (PDF)", "Download my housing form (PDF)")}
            </Link>
            <Link href="/etudiant/dossier" className="flex items-center justify-center gap-2 rounded-full border border-border py-3 text-sm font-medium hover:bg-accent">
              {t("Suivre mon dossier", "Track my application")}
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </main>
      </div>
    )
  }

  const bloque =
    campagne && !campagne.depotOuvert
      ? {
          message: t("Dépôt des dossiers fermé", "Applications are closed"),
          detail: t(
            `La campagne ${campagne.annee} n'accepte pas de nouvelles demandes actuellement (période : ${campagne.dateDebut} – ${campagne.dateFin}).`,
            `The ${campagne.annee} application round is not accepting new applications right now (application period: ${dateEtudiant(campagne.dateDebut, locale, intl)} – ${dateEtudiant(campagne.dateFin, locale, intl)}).`,
          ),
        }
      : isLoaded && dossiers.some((d) => d.statut !== "Refusé")
        ? { message: t("Vous avez déjà une demande en cours", "You already have an application in progress"), detail: t("Une seule demande est acceptée par campagne. Suivez-la depuis « Dossier ».", "You can apply once per round. Track your application under Application.") }
        : null

  if (bloque) {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={t("Nouvelle demande", "New application")} />
        <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-8 lg:px-8">
          <ActionNotification type="info" message={bloque.message} detail={bloque.detail} />
          <Link href="/etudiant/dossier" className="flex items-center justify-center rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground">
            {t("Ouvrir mon dossier", "Open my application")}
          </Link>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Demande de chambre", "Room application")} />

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>
              {t("Étape ", "Step ")}{etape}{t(" sur ", " of ")}{etapes.length} : {etapes[etape - 1]}
            </span>
            <span>{t("Année ", "Year ")}{campagne?.annee ?? ""}</span>
          </div>
          <Progress value={(etape / etapes.length) * 100} aria-valuetext={t(`Étape ${etape} sur ${etapes.length}`, `Step ${etape} of ${etapes.length}`)} className="h-1.5" />
        </div>

        {etape === 1 &&
          cadre(t("État-civil du candidat", "Personal details"), t("Tel qu'il figure sur votre acte de naissance.", "Enter your details as they appear on your birth certificate."), (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {campagne?.validationOcr && (
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <FileUploader
                    id="scan-etat-civil"
                    label={t("Scanner un justificatif (facultatif)", "Scan a supporting document (optional)")}
                    description={t("Photographiez ou choisissez un justificatif d’état civil lisible. Vous pourrez vérifier les suggestions avant de les appliquer, ou remplir les champs vous-même.", "Take a photo of a legible identity document or choose a file. You can review suggestions before applying them, or fill in the fields yourself.")}
                    accept="JPG, PNG"
                    camera="document"
                    isUploading={envoiOcr}
                    error={erreurOcr}
                    onUpload={lireDocument}
                  />
                  {lectureOcr && (propositionsOcr.length ? (
                    <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3 text-sm">
                      <h3 className="font-semibold">{t("Informations à vérifier", "Review suggested details")}</h3>
                      <p className="text-xs text-muted-foreground">{t("Comparez ces suggestions avec le document. Seuls les champs vides seront complétés.", "Check the suggestions against your document. Only empty fields will be filled in.")}</p>
                      <dl className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {propositionsOcr.map(({ cle, label, valeur }) => (
                          <div key={cle} className="min-w-0">
                            <dt className="text-xs text-muted-foreground">{label}</dt>
                            <dd className="break-words font-medium">{cle === "dateNaissance" ? t(valeur.split("-").reverse().join("/"), dateEtudiant(valeur, locale, intl)) : valeur}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={appliquerPropositionsOcr} className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground">
                          {t("Appliquer les suggestions", "Apply suggestions")}
                        </button>
                        <button type="button" onClick={() => setLectureOcr(null)} className="rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-accent">
                          {t("Ignorer", "Ignore")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p role="status" className="text-xs text-muted-foreground">
                      {confianceOcr ? t("La lecture n’a proposé aucune information valide pour les champs vides.", "The scan didn't find valid information for any empty fields.") : t("Aucune suggestion automatique n’est disponible. Vous pouvez remplir les champs manuellement.", "No automatic suggestions are available. You can fill in the fields yourself.")}
                    </p>
                  ))}
                </div>
              )}
              <Champ label={t("Nom(s)", "Surname(s)")} requis>{texte("nom")}</Champ>
              <Champ label={t("Prénom(s)", "Given name(s)")} requis>{texte("prenom")}</Champ>
              <Champ label={t("Date de naissance", "Date of birth")} requis>
                {texte("dateNaissance", { type: "date", value: dateNaissance, readOnly: !!dateCompte, "aria-describedby": "conditions-date-naissance" })}
              </Champ>
              <p id="conditions-date-naissance" className="text-[11px] text-muted-foreground sm:col-span-2">
                {dateCompte && t("Date de naissance issue de votre compte. ", "Date of birth from your account. ")}
                {dateNaissance && !ageOk
                  ? t(messageLimiteAge(ageMin, ageMax), `University residence is available only to students aged ${ageMin} to ${ageMax}.`)
                  : t(`Accès à la cité : ${ageMin} à ${ageMax} ans.`, `University residence eligibility: ages ${ageMin} to ${ageMax}.`)}
              </p>
              <Champ label={t("Lieu de naissance", "Place of birth")} requis>{texte("lieuNaissance")}</Champ>
              <Champ label={t("Sexe", "Sex")} requis>
                <select value={f.sexe} onChange={(e) => set("sexe", e.target.value)} className={champ}>
                  <option value="">{t("Choisir…", "Select…")}</option>
                  <option value="MASCULIN">{t("Masculin", "Male")}</option>
                  <option value="FÉMININ">{t("Féminin", "Female")}</option>
                </select>
              </Champ>
              <Champ label={t("Nationalité", "Nationality")} requis>{texte("nationalite")}</Champ>
              <Champ label={t("Téléphone", "Phone")} requis>{texte("telephone", { type: "tel", inputMode: "tel" })}</Champ>
              <Champ label={t("E-mail", "Email")} requis>{texte("email", { type: "email" })}</Champ>
              <Champ label={t("Région d'origine", "Region of origin")} requis>
                <select
                  value={f.regionOrigine}
                  onChange={(e) => setF((p) => ({ ...p, regionOrigine: e.target.value, departementOrigine: "" }))}
                  className={champ}
                >
                  <option value="">{t("Choisir…", "Select…")}</option>
                  {[...REGIONS, "Hors Cameroun"].map((r) => (
                    <option key={r} value={r}>{libelleEtudiant(r, t, s)}</option>
                  ))}
                </select>
              </Champ>
              <Champ label={t("Département d'origine", "Division of origin")} requis={!!DEPARTEMENTS[f.regionOrigine]}>
                <select
                  value={f.departementOrigine}
                  onChange={(e) => set("departementOrigine", e.target.value)}
                  disabled={!DEPARTEMENTS[f.regionOrigine]}
                  className={`${champ} disabled:opacity-50`}
                >
                  <option value="">{f.regionOrigine === "Hors Cameroun" ? t("Sans objet", "Not applicable") : f.regionOrigine ? t("Choisir…", "Select…") : t("Choisissez d'abord la région", "Select a region first")}</option>
                  {(DEPARTEMENTS[f.regionOrigine] ?? []).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Champ>
              <Champ label={t("Résidence actuelle", "Current address")} requis className="sm:col-span-2">
                {texte("residenceActuelle", { placeholder: t("Quartier, ville, ou « Cité U »", "Neighbourhood, city or university residence") })}
              </Champ>
              <div className="sm:col-span-2">
                <OuiNon label={t("Êtes-vous en situation de handicap ?", "Do you have a disability?")} valeur={f.handicap} onChange={(v) => set("handicap", v)} />
              </div>
            </div>
          ))}

        {etape === 2 &&
          cadre(t("Cursus scolaire", "Academic history"), t("Votre établissement et votre parcours en cité.", "Your institution and previous residence stays."), (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Champ label={t("Établissement (faculté ou école)", "Institution (faculty or school)")} requis className="sm:col-span-2">
                <select value={f.faculte} onChange={(e) => set("faculte", e.target.value)} className={champ}>
                  <option value="">{t("Choisir…", "Select…")}</option>
                  {(campagne?.etablissements ?? []).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Champ>
              <Champ label={t("N° matricule", "Student ID number")} requis>{texte("matricule", { readOnly: !!user?.matricule })}</Champ>
              <Champ label={t("Niveau d'études", "Year of study")} requis>
                <select value={f.niveau} onChange={(e) => set("niveau", e.target.value)} className={champ}>
                  <option value="">{t("Choisir…", "Select…")}</option>
                  {niveauxEtude.map((n) => (
                    <option key={n} value={n}>{libelleEtudiant(n, t, s)}</option>
                  ))}
                </select>
              </Champ>
              <Champ label={t("Filière", "Programme")} requis>{texte("filiere", { placeholder: t("Ex. Biochimie", "E.g. Biochemistry") })}</Champ>
              <Champ label={t("Niveau ou classe reprise", "Year or class being repeated")}>{texte("classeReprise", { placeholder: t("Si vous redoublez", "If you're repeating a year") })}</Champ>
              <Champ label={t("Votre inscription cette année", "Your enrolment this year")} requis className="sm:col-span-2">
                <select value={f.typeEtudiant} onChange={(e) => set("typeEtudiant", e.target.value as never)} className={champ}>
                  <option value="">{t("Choisir…", "Select…")}</option>
                  <option value="nouveau">{t("Nouvel étudiant (préinscription)", "New student (pre-registration)")}</option>
                  <option value="ancien">{t("Ancien étudiant (droits universitaires payés l'an dernier)", "Returning student (last year's university fees paid)")}</option>
                </select>
              </Champ>
              <div className="sm:col-span-2 flex flex-col gap-3">
                <OuiNon label={t("Avez-vous déjà habité la Cité-U ?", "Have you lived in a university residence before?")} valeur={f.dejaHabite} onChange={(v) => set("dejaHabite", v)} />
                {f.dejaHabite && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Champ label={t("La 1ère année", "First year")} requis>{texte("premiereAnnee", { inputMode: "numeric", maxLength: 4, placeholder: "2024" })}</Champ>
                    <Champ label={t("La dernière année", "Last year")} requis>{texte("derniereAnnee", { inputMode: "numeric", maxLength: 4, placeholder: "2026" })}</Champ>
                  </div>
                )}
                <OuiNon label={t("Êtes-vous boursier ?", "Do you receive a scholarship?")} valeur={f.boursier} onChange={(v) => set("boursier", v)} />
              </div>
            </div>
          ))}

        {etape === 3 &&
          cadre(t("Autres renseignements", "Additional information"), t("Vos parents, votre correspondant à Yaoundé, vos activités.", "Your parents, your contact in Yaoundé and your activities."), (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Champ label={t("Nom du père", "Father's name")}>{texte("nomPere")}</Champ>
              <Champ label={t("Profession du père", "Father's occupation")}>{texte("professionPere")}</Champ>
              <Champ label={t("Nom de la mère", "Mother's name")}>{texte("nomMere")}</Champ>
              <Champ label={t("Profession de la mère", "Mother's occupation")}>{texte("professionMere")}</Champ>
              <Champ label={t("Adresse des parents (ville, quartier)", "Parents' address (city, neighbourhood)")} requis className="sm:col-span-2">{texte("adresseFamille")}</Champ>
              <Champ label={t("Correspondant à Yaoundé", "Contact in Yaoundé")} requis>{texte("correspondant")}</Champ>
              <Champ label={t("Téléphone du correspondant", "Contact's phone number")} requis>{texte("telephoneCorrespondant", { type: "tel", inputMode: "tel" })}</Champ>
              <Champ label={t("Ville ou adresse du correspondant", "Contact's city or address")} className="sm:col-span-2">{texte("villeCorrespondant")}</Champ>
              <div className="sm:col-span-2 flex flex-col gap-3 border-t border-border pt-4">
                <OuiNon label={t("Pratiquez-vous un sport ?", "Do you play any sports?")} valeur={f.sport} onChange={(v) => set("sport", v)} />
                <OuiNon label={t("Pratiquez-vous un art ?", "Do you practise any arts?")} valeur={f.art} onChange={(v) => set("art", v)} />
              </div>
            </div>
          ))}

        {etape === 4 &&
          cadre(t("Logement souhaité", "Housing preference"), t("Le montant annuel comprend dix mois de loyer et la caution.", "The annual amount includes ten months' rent and the deposit."), (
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
                      {tc.description} · {((tc.tarif - CAUTION) / 10).toLocaleString(formatNombre)}{t(" F × 10 mois + ", " FCFA × 10 months + ")}{CAUTION.toLocaleString(formatNombre)}{t(" F de caution", " FCFA deposit")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold">{tc.tarif.toLocaleString(formatNombre)}{t(" F", " FCFA")}</span>
                </button>
              ))}
              <Champ label={t("Cité souhaitée", "Preferred university residence")} requis>
                <select value={cite} onChange={(e) => setCite(e.target.value)} className={champ}>
                  <option value="">{t("Choisir une cité…", "Select a university residence…")}</option>
                  {(campagne?.cites ?? []).map((c) => (
                    <option key={c.nom} value={c.nom}>
                      {c.nom} ({c.places}{t(" lits libres, bâtiments ", " available beds, buildings ")}{c.batiments.join(", ")})
                    </option>
                  ))}
                </select>
              </Champ>
            </div>
          ))}

        {etape === 5 &&
          cadre(t("Pièces justificatives", "Supporting documents"), t("Photo ou PDF. La fiche de logement, elle, est produite pour vous à la fin.", "Upload photos or PDFs. Your housing form will be generated at the end."), (
            <div className="flex flex-col gap-3">
              {pieces.map((p) => (
                <FileUploader
                  key={p.id}
                  id={p.id}
                  label={s(p.nom)}
                  description={t(p.description, p.descriptionEn)}
                  accept={p.formats}
                  maxSizeText="10 Mo"
                  obligatoire={!!obligatoire(p)}
                  fileName={fichiers[p.id]?.nom ?? null}
                  warning={messageEtudiant(fichiers[p.id]?.avertissement ?? "", t)}
                  isUploading={!!envoisPieces[p.id]}
                  camera={p.id === "photos-4x4" ? "photo-identite" : "document"}
                  error={erreursPieces[p.id]}
                  onUpload={(file) => televerser(p.id, file)}
                  onRemove={() => {
                    setFichiers(({ [p.id]: _, ...reste }) => reste)
                    setErreursPieces((precedentes) => ({ ...precedentes, [p.id]: "" }))
                  }}
                />
              ))}
            </div>
          ))}

        {etape === 6 &&
          cadre(t("Engagement", "Declaration"), t("À lire avant d'envoyer : il figure sur votre fiche de logement.", "Read this before submitting. It appears on your housing form."), (
            <div className="flex flex-col gap-4">
              <div className="max-h-72 overflow-y-auto rounded-2xl bg-secondary p-4 text-sm leading-relaxed">
                <p>
                  {t("Je soussigné, ", "I, the undersigned, ")}<b>{f.nom} {f.prenom}</b>{t(", matricule ", ", student ID ")}<b>{f.matricule}</b>{t(", m'engage, au cas où une chambre venait à m'être attribuée, à respecter scrupuleusement le Règlement Intérieur de la Cité Universitaire, et notamment :", ", agree to follow the university residence rules if I am assigned a room. In particular, I agree to:")}
                </p>
                <ul className="mt-2 list-disc pl-5">
                  <li>
                    {t("à payer intégralement mon loyer annuel (dix mois, du 1er octobre au 31 juillet), soit", "pay my annual rent in full (ten months, from 1 October to 31 July):")}{" "}
                    {tarifs?.Individuelle.toLocaleString(formatNombre)}{t(" F pour une chambre individuelle ou ", " FCFA for a single room or ")}{tarifs?.Commune.toLocaleString(formatNombre)}{t(" F pour une chambre collective, caution de ", " FCFA for a shared room, including a deposit of ")}{CAUTION.toLocaleString(formatNombre)}{t(" F comprise ;", " FCFA;")}
                  </li>
                  {engagementsLogement(t).map(({ key, label }) => (
                    <li key={key}>{label}</li>
                  ))}
                </ul>
                <p className="mt-2">
                  {t("Faute pour moi d'observer scrupuleusement ces points, j'accepte que me soient appliquées les sanctions prévues par ledit Règlement.", "If I fail to follow these rules, I accept the penalties set out in them.")}
                </p>
              </div>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
                {t("Je déclare sur l'honneur que les informations saisies sont exactes.", "I declare that the information I provided is accurate.")}
              </label>
              <label className="flex items-start gap-3 text-sm font-medium">
                <input type="checkbox" checked={engagement} onChange={(e) => setEngagement(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--brand)]" />
                {t("Lu et approuvé : je m'engage à respecter le Règlement Intérieur.", "I have read and agree to follow the residence rules.")}
              </label>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                {t("Demande pour une ", "Application for a ")}{typeChambre === "Individuelle" ? t("chambre individuelle", "single room") : t("chambre collective", "shared room")}, {cite}{t(", avec", ", with")}{" "}
                {Object.keys(fichiers).length}{t(" pièce(s) jointe(s).", " attachment(s).")}
              </p>
            </div>
          ))}

        {erreur && <ActionNotification type="error" message={erreur} onDismiss={() => setErreur("")} />}
        {!complet[etape - 1] && (
          <p className="text-center text-xs text-muted-foreground">{t("Renseignez les champs marqués d'un astérisque pour continuer.", "Complete the required fields to continue.")}</p>
        )}

        <div className="flex items-center gap-3">
          {etape > 1 && (
            <button onClick={() => setEtape(etape - 1)} className="flex flex-1 items-center justify-center gap-2 rounded-full border border-border py-3 text-sm font-medium hover:bg-accent">
              <ChevronLeft className="h-4 w-4" strokeWidth={2} />
              {t("Précédent", "Previous")}
            </button>
          )}
          {etape < etapes.length ? (
            <button
              onClick={() => setEtape(etape + 1)}
              disabled={!complet[etape - 1]}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("Suivant", "Next")}
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </button>
          ) : (
            <button
              onClick={soumettre}
              disabled={envoi || !complet.every(Boolean)}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-brand py-3 text-sm font-semibold text-brand-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2.5} />}
              {t("Envoyer ma demande", "Submit my application")}
            </button>
          )}
        </div>
      </main>
    </div>
  )
}
