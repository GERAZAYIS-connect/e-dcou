import fs from "node:fs"
import path from "node:path"
import { cookies } from "next/headers"
import Link from "next/link"
import {
  ArrowUpRight, CalendarDays, Check, ChevronRight, CreditCard, FileUp, FolderSearch, KeyRound, RefreshCw, Scale,
  ShieldCheck, Wrench,
} from "lucide-react"
import { CampusCanvas3DLazy } from "@/components/three/campus-canvas-lazy"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { getI18n } from "@/lib/i18n/server"
import { urlMediaAccueil } from "@/lib/medias-accueil"
import { db } from "@/lib/server/db"
import { campagneEstOuverte, dateDuJour, getParametres, listBatiments } from "@/lib/server/domain"
import { SESSION_COOKIE, sessionDepuisJeton } from "@/lib/server/http"
import { listerMediasAccueil } from "@/lib/server/medias-accueil"
import { espaceCompte } from "@/lib/types"

// Les dates, les loyers et les places libres sont lus en base à chaque visite.
export const dynamic = "force-dynamic"

/** Astérisque orange : la signature graphique des titres. */
function Etoile({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`inline-block h-[0.6em] w-[0.6em] text-brand ${className}`}>
      <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  )
}

const btnNoir =
  "inline-flex items-center justify-center gap-2 rounded-[10px] bg-primary px-6 py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand hover:text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
const btnContour =
  "inline-flex items-center justify-center gap-2 rounded-[10px] border border-foreground px-6 py-3 text-sm font-medium transition-colors hover:border-brand hover:bg-brand hover:text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
const h2 = "font-heading text-4xl font-medium leading-[1.1] sm:text-5xl lg:text-[3.5rem]"

export default async function Home() {
  const { t, s, intl } = await getI18n()
  const jour = (iso: string, annee = true) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(intl, {
    day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}), timeZone: "Africa/Douala",
  })
  const fcfa = (n: number) => `${n.toLocaleString(intl)} FCFA`
  const pieces = [
    t("Carte nationale d'identité, recto et verso", "National identity card, front and back"),
    t("Acte de naissance, copie certifiée conforme", "Certified copy of your birth certificate"),
    t("Reçu de préinscription (nouveaux) ou des droits universitaires (anciens)", "Pre-registration receipt (new students) or tuition fee receipt (returning students)"),
    t("Deux photos 4×4 récentes", "Two recent 4 × 4 ID photos"),
  ]
  const d = db()
  const { user } = sessionDepuisJeton(d, (await cookies()).get(SESSION_COOKIE)?.value)
  const espace = user ? espaceCompte(user) : "/connexion"
  const libelleEspace = user ? t("Mon espace", "My portal") : t("Se connecter", "Sign in")
  const { campagne, tarifs, options } = getParametres(d)
  const batiments = listBatiments(d)
  const cites = [...new Set(batiments.map((b) => b.cite))].map((nom) => ({ nom, batiments: batiments.filter((b) => b.cite === nom) }))
  const libres = batiments.reduce((s, b) => s + Math.max(0, b.total - b.occupe), 0)
  const photosDesCites = new Map(listerMediasAccueil(d).map((media) => [media.cite, media]))
  const bandeau = photosDesCites.get(null)
  const photoLocale = bandeau ? undefined : ["hero.webp", "hero.jpg"].find((fichier) => fs.existsSync(path.join(process.cwd(), "public", fichier)))
  const photo = bandeau ? urlMediaAccueil(bandeau.id) : photoLocale ? `/${photoLocale}` : null
  const actualites = d.all("SELECT titre, resume, categorie, date_publication FROM actualites WHERE publie = 1 ORDER BY date_publication DESC, id DESC LIMIT 3")

  const aujourdhui = dateDuJour()
  const ouvert = campagneEstOuverte(campagne)
  const etat = ouvert
    ? t(`Jusqu'au ${jour(campagne.dateFin, false)}`, `Until ${jour(campagne.dateFin, false)}`)
    : aujourdhui < campagne.dateDebut && campagne.depotOuvert
      ? t(`Ouverture le ${jour(campagne.dateDebut, false)}`, `Opens on ${jour(campagne.dateDebut, false)}`)
      : t("Fermés pour cette campagne", "Closed for this cycle")

  // Frise : chaque repère est placé à sa date entre l'ouverture et l'échéance de paiement.
  const ms = (iso: string) => new Date(`${iso}T12:00:00Z`).getTime()
  const debut = ms(campagne.dateDebut)
  const duree = Math.max(1, ms(campagne.echeancePaiement) - debut)
  const position = (iso: string) => Math.min(100, Math.max(0, ((ms(iso) - debut) / duree) * 100))
  const reperes = [
    { date: campagne.dateDebut, nom: t("Ouverture des dépôts", "Applications open"), detail: t("Créez votre compte et déposez votre demande en ligne.", "Create your account and apply online.") },
    { date: campagne.dateFin, nom: t("Clôture des dépôts", "Applications close"), detail: t("Passé ce jour, aucune nouvelle demande n'est acceptée.", "No new applications are accepted after this date.") },
    { date: campagne.echeancePaiement, nom: t("Date limite de paiement", "Payment deadline"), detail: t("Le loyer annuel doit être réglé pour conserver la chambre.", "Pay your annual rent by this date to keep your room.") },
  ]
  const enCours = aujourdhui >= campagne.dateDebut && aujourdhui <= campagne.echeancePaiement

  const raccourcis = [
    {
      titre: t("Candidature", "Housing applications"),
      actions: [
        { nom: t("Déposer une demande", "Apply for a room"), detail: t("Remplir le formulaire et joindre les pièces demandées.", "Fill in the application and attach your documents."), icon: FileUp, href: "/etudiant/demande" },
        { nom: t("Suivre mon dossier", "Track my application"), detail: t("Consulter l’avancement de ma demande et la décision.", "Check the status and decision on your application."), icon: FolderSearch, href: "/etudiant/dossier" },
        { nom: t("Déposer un recours", "Submit an appeal"), detail: t("Demander le réexamen d’un dossier refusé.", "Request a review of a rejected application."), icon: Scale, href: "/etudiant/recours" },
      ],
    },
    {
      titre: t("Logement et paiements", "Housing and payments"),
      actions: [
        { nom: t("Payer mon loyer", "Pay my rent"), detail: t("Consulter le solde de mon loyer et effectuer un versement.", "Check your rent balance and make a payment."), icon: CreditCard, href: "/etudiant/paiement" },
        { nom: t("Renouveler ma chambre", "Renew my room"), detail: t("Demander à garder ma chambre pour la prochaine campagne.", "Request to keep your room for the next housing cycle."), icon: RefreshCw, href: "/etudiant/renouvellement" },
        { nom: t("Vérifier un reçu", "Verify a receipt"), detail: t("Vérifier l’authenticité d’un reçu avec son code, sans compte.", "Use the receipt code to verify it without signing in."), icon: ShieldCheck, href: "/verification" },
      ],
    },
    {
      titre: t("Vie en cité", "Residence life"),
      actions: [
        { nom: t("Signaler une panne", "Report a maintenance issue"), detail: t("Prévenir le concierge d’un problème dans ma chambre ou mon bâtiment.", "Tell your caretaker about a problem in your room or building."), icon: Wrench, href: "/etudiant/signalement" },
        { nom: t("Activités des cités", "Residence activities"), detail: t("Voir les prochains événements et m’inscrire aux activités.", "Find upcoming events and sign up for activities."), icon: CalendarDays, href: "/etudiant/activites" },
      ],
    },
  ]

  const etapes = [
    {
      icon: FileUp, nom: t("Déposez votre dossier", "Submit your application"), href: "/etudiant/demande", lien: t("Déposer ma demande", "Apply for a room"),
      detail: t("Créez votre compte avec votre matricule, remplissez la fiche de logement en ligne, choisissez la cité et le type de chambre, puis joignez vos pièces.", "Create an account with your student ID, fill in the housing form, choose a residence and room type, and attach your documents."),
    },
    {
      icon: FolderSearch, nom: t("Suivez la décision", "Track the decision"), href: "/etudiant/dossier", lien: t("Suivre mon dossier", "Track my application"),
      detail: t("Vos pièces sont contrôlées, puis la commission délibère. Si votre dossier est retenu, une chambre vous est attribuée automatiquement.", "Your documents are checked before the housing committee meets. If your application is approved, a room is assigned automatically."),
    },
    {
      icon: KeyRound, nom: t("Payez et emménagez", "Pay and move in"), href: "/etudiant/paiement", lien: t("Payer mon loyer", "Pay my rent"),
      detail: options.paiementMomo
        ? t("Réglez par MTN Mobile Money, Orange Money ou au guichet, puis présentez votre reçu au concierge de votre bâtiment.", "Pay with MTN Mobile Money, Orange Money or at the payment desk, then show your receipt to your building caretaker.")
        : t("Réglez au guichet, déclarez le versement en ligne, puis présentez votre reçu au concierge de votre bâtiment.", "Pay at the payment desk, record the payment online, then show your receipt to your building caretaker."),
    },
  ]

  const questions = [
    [t("Qui peut demander une chambre ?", "Who can apply for a room?"), t(`Tout étudiant inscrit ou préinscrit dans une faculté ou une école de l'Université de Yaoundé I, disposant d'un matricule et âgé de ${campagne.ageMin} à ${campagne.ageMax} ans. Une seule demande est acceptée par étudiant et par campagne.`, `Any student aged ${campagne.ageMin} to ${campagne.ageMax} who has a student ID and is registered or pre-registered in a faculty or school at the University of Yaoundé I. One application is accepted per student per cycle.`)],
    [t("Comment les dossiers sont-ils départagés ?", "How are applications assessed?"), t("La commission d'attribution tient compte du statut de boursier, de l'éloignement du domicile familial, de l'année d'étude et de la situation sociale. La décision est prise à la majorité des membres présents.", "The housing committee considers scholarship status, distance from the family home, year of study and personal circumstances. Decisions are made by majority vote of the members present.")],
    [t("Mon dossier a été refusé, que faire ?", "What if my application is rejected?"), t("Le motif du refus est indiqué dans votre espace. Vous pouvez déposer un recours motivé, une seule fois ; il est réexaminé par la commission.", "You can see the reason in your student portal and submit one appeal with an explanation. The committee will review it.")],
    [t("Je peux payer en plusieurs fois ?", "Can I pay in instalments?"), t(`Oui. Vous pouvez verser le loyer en plusieurs paiements, tant que la totalité est réglée avant le ${jour(campagne.echeancePaiement)}. Chaque paiement donne lieu à un reçu.`, `Yes. You can pay your rent in instalments, as long as it is paid in full before ${jour(campagne.echeancePaiement)}. Each payment comes with a receipt.`)],
    [t("Je loge déjà en cité, dois-je refaire une demande ?", "I already live in a residence. Do I have to reapply?"), t("Non. Les résidents confirment leur renouvellement depuis leur espace. Il est validé automatiquement si le loyer est soldé et que vous gardez la même chambre.", "No. Confirm your renewal in the student portal. It is approved automatically if your rent is paid in full and you are keeping the same room.")],
    [t("Une panne dans ma chambre ou mon bâtiment ?", "What if something breaks in my room or building?"), t("Signalez-la depuis votre espace, avec une photo si possible. Le concierge de votre bâtiment reçoit le signalement et vous êtes prévenu quand il est résolu.", "Report it through the student portal, with a photo if possible. Your building caretaker will receive the report, and you will be notified when it is resolved.")],
  ]

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 sm:gap-x-6 sm:px-5 lg:px-10">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            { }
            <img src="/blason-uy1.png" alt={t("Blason de l'Université de Yaoundé I", "University of Yaoundé I coat of arms")} className="h-9 w-auto shrink-0 rounded-md bg-white p-0.5 sm:h-12" />
            <span className="flex flex-col leading-none">
              <span className="font-heading text-xl font-medium sm:text-2xl">{t("Cités UY1", "UY1 Residences")}</span>
              <span className="text-[11px] text-muted-foreground">{t("Œuvres universitaires", "Student services")}</span>
            </span>
          </Link>
          <nav aria-label={t("Sections de la page", "Page sections")} className="hidden items-center gap-5 text-[15px] font-medium lg:flex">
            <a href="#demarches" className="hover:text-brand">{t("Démarches", "How to apply")}</a>
            <a href="#cites" className="hover:text-brand">{t("Cités", "Residences")}</a>
            <a href="#calendrier" className="hover:text-brand">{t("Calendrier", "Key dates")}</a>
            <a href="#pieces" className="hover:text-brand">{t("Pièces", "Documents")}</a>
            <a href="#questions" className="hover:text-brand">{t("Questions", "FAQ")}</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch />
            <Link href={espace} className={`${btnContour} !px-2.5 !py-2.5 !text-xs sm:!px-5 sm:!text-sm`}>
              {libelleEspace}
              <ArrowUpRight aria-hidden="true" className="hidden h-4 w-4 sm:block" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Bandeau : bloc arrondi, titre centré, barre de repères */}
        <section
          className="facade relative mx-3 overflow-hidden rounded-[28px] px-5 pb-16 pt-20 text-white sm:mx-5 lg:mx-10 lg:rounded-[40px] lg:pb-24 lg:pt-28"
          style={photo ? { backgroundImage: `linear-gradient(rgb(0 0 0 / 0.6), rgb(0 0 0 / 0.6)), url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          {!photo && <>
            <span aria-hidden="true" className="absolute -left-10 -top-10 h-32 w-32 rounded-full bg-brand lg:h-44 lg:w-44" />
            <span aria-hidden="true" className="absolute -bottom-12 -right-8 h-28 w-28 rotate-12 rounded-[2rem] bg-brand lg:h-40 lg:w-40" />
          </>}
          <div className="relative mx-auto max-w-5xl text-center">
            <h1 className="text-[2.9rem] leading-[1.02] sm:text-7xl lg:text-[6.5rem]">
              <Etoile className="mr-3 align-baseline" />
              {t("Trouvez votre chambre en cité universitaire", "Find your room in a university residence")}
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-white/85">
              {t(`${libres} lits encore libres dans ${batiments.length} bâtiments de l’Université de Yaoundé I. Campagne ${campagne.annee}.`, `${libres} beds available across ${batiments.length} University of Yaoundé I buildings. Application cycle ${campagne.annee}.`)}
            </p>

            <dl className="mx-auto mt-10 grid max-w-4xl overflow-hidden rounded-[20px] bg-white text-left text-black shadow-2xl sm:grid-cols-3 sm:items-stretch">
              <div className="border-b border-black/10 px-6 py-4 sm:border-b-0 sm:border-r">
                <dt className="text-sm text-black/55">{t("Chambre collective", "Shared room")}</dt>
                <dd className="mt-0.5 font-medium">{fcfa(tarifs.Commune)} {t("par an", "per year")}</dd>
              </div>
              <div className="border-b border-black/10 px-6 py-4 sm:border-b-0 sm:border-r">
                <dt className="text-sm text-black/55">{t("Chambre individuelle", "Single room")}</dt>
                <dd className="mt-0.5 font-medium">{fcfa(tarifs.Individuelle)} {t("par an", "per year")}</dd>
              </div>
              <div className="px-6 py-4">
                <dt className="text-sm text-black/55">{t("Dépôt des dossiers", "Applications")}</dt>
                <dd className="mt-0.5 font-medium">{etat}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Accès rapides */}
        <section aria-labelledby="demarches-en-ligne" className="mx-auto max-w-[1400px] px-5 pt-14 lg:px-10">
          <h2 id="demarches-en-ligne" className="font-heading text-3xl font-medium sm:text-4xl">{t("Vos démarches en ligne", "Online services")}</h2>
          <p className="mt-2 text-muted-foreground">{t("Retrouvez les services utiles pour votre demande, votre logement et la vie en cité.", "Find the right service for your application, your room or life in residence.")}</p>
          <div className="mt-7 grid items-start gap-4 border-b border-border pb-14 md:grid-cols-3">
            {raccourcis.map(({ titre, actions }) => (
              <div key={titre} className="min-w-0 rounded-2xl border border-border bg-card">
                <h3 className="rounded-t-2xl border-b border-border bg-secondary/60 px-4 py-3 font-semibold">{titre}</h3>
                <ul className="divide-y divide-border">
                  {actions.map(({ nom, detail, icon: Icon, href }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="group flex items-start gap-3 px-4 py-4 transition-colors hover:bg-secondary/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                      >
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary text-brand">
                          <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold group-hover:underline">{nom}</p>
                          <p className="mt-1 text-sm leading-snug text-muted-foreground">{detail}</p>
                        </div>
                        <ChevronRight aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-brand" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Démarches : trois temps, donc numérotés */}
        <section id="demarches" className="differe mx-auto max-w-[1400px] scroll-mt-24 px-5 py-20 lg:px-10">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className={h2}>
              {t("Comment obtenir", "How to get")} <em>{t("votre chambre", "your room")}</em> <Etoile />
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">{t("Trois étapes, toutes en ligne, sans file d'attente au guichet.", "Three steps, all online, with no waiting in line.")}</p>
          </div>
          <ol className="mt-12 grid gap-6 lg:grid-cols-3">
            {etapes.map((e, i) => (
              <li key={e.nom} className="flex flex-col items-center rounded-[20px] border border-border px-8 py-10 text-center transition-colors hover:border-brand">
                <span className="relative flex h-20 w-20 items-center justify-center rounded-full border border-foreground">
                  <e.icon className="h-8 w-8" strokeWidth={1.25} />
                  <span className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                </span>
                <h3 className="mt-6 text-xl font-semibold">{e.nom}</h3>
                <p className="mt-3 flex-1 leading-relaxed text-muted-foreground">{e.detail}</p>
                <Link href={e.href} className={`${btnContour} mt-7`}>
                  {e.lien}
                </Link>
              </li>
            ))}
          </ol>
        </section>

        {/* Cités, bâtiments et concierges */}
        <section id="cites" className="differe mx-auto max-w-[1400px] scroll-mt-24 px-5 pb-20 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className={h2}>
                {t("Les cités et", "Residences and")} <em>{t("leurs bâtiments", "their buildings")}</em> <Etoile />
              </h2>
              <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
                {t("Chaque bâtiment a son concierge : il vous remet les clés, contrôle votre reçu et suit les pannes que vous signalez.", "Each building has a caretaker who hands over your keys, checks your receipt and follows up on maintenance reports.")}
              </p>
            </div>
            {options.maquette3d && (
              <a href="#campus" className={btnNoir}>
                {t("Voir le campus en 3D", "View the campus in 3D")}
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </a>
            )}
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {cites.map((cite) => {
              const reste = cite.batiments.reduce((s, b) => s + Math.max(0, b.total - b.occupe), 0)
              const media = photosDesCites.get(cite.nom)
              return (
                <article key={cite.nom} className="facade flex flex-col overflow-hidden rounded-[30px] p-3 text-white">
                  <div className="relative flex items-start justify-between gap-4 overflow-hidden rounded-[22px] px-5 pb-16 pt-6 lg:px-7">
                    {media && <>
                      {/* WebP servi à sa taille optimisée ; les cartes hors écran sont chargées à la demande. */}
                      <img src={urlMediaAccueil(media.id)} alt="" width={media.largeur} height={media.hauteur} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                      <span aria-hidden="true" className="absolute inset-0 bg-black/60" />
                    </>}
                    <div className="relative">
                      <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold">
                        {reste ? t("Places disponibles", "Places available") : t("Complet", "Full")}
                      </span>
                      <h3 className="mt-4 font-heading text-4xl font-medium">{cite.nom}</h3>
                    </div>
                    <p className="relative text-right">
                      <span className="font-heading text-5xl font-medium">{reste}</span>
                      <span className="block text-sm text-white/70">{t("lits libres", "available beds")}</span>
                    </p>
                  </div>
                  <div className="rounded-[22px] bg-white px-5 py-2 text-black lg:px-6">
                    <table className="w-full text-left text-[15px]">
                      <thead className="text-sm text-black/55">
                        <tr className="border-b border-black/10">
                          <th className="py-3 pr-3 font-normal">{t("Bâtiment", "Building")}</th>
                          <th className="py-3 pr-3 font-normal">{t("Chambres", "Rooms")}</th>
                          <th className="py-3 pr-3 font-normal">{t("Concierge", "Caretaker")}</th>
                          <th className="py-3 text-right font-normal">{t("Libres", "Vacant")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cite.batiments.map((b) => (
                          <tr key={b.code} className="border-b border-black/10 last:border-0">
                            <td className="py-3 pr-3 font-heading text-2xl font-medium">{b.code}</td>
                            <td className="py-3 pr-3">{t(`${b.type}s`, s(b.type))}</td>
                            <td className="py-3 pr-3">{b.concierge === "Poste vacant" ? t("Poste vacant", "Vacant position") : b.concierge}</td>
                            <td className="py-3 text-right font-semibold">{Math.max(0, b.total - b.occupe) || t("Complet", "Full")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* Calendrier de la campagne, sur fond pêche */}
        <section id="calendrier" className="differe scroll-mt-24 bg-brand-soft">
          <div className="mx-auto max-w-[1400px] px-5 py-20 lg:px-10">
            <h2 className={h2}>
              {t("Les dates", "Key")} <em>{t("à retenir", "dates")}</em> <Etoile />
            </h2>
            <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
              {t("La commission se réunit par séances entre l'ouverture et la clôture. Chaque avancée de votre dossier vous est notifiée dans votre espace.", "The committee meets during the application period. You will be notified of every update in your student portal.")}
            </p>

            <div className="relative mt-20 hidden h-28 md:block" aria-hidden="true">
              <div className="absolute inset-x-0 top-2 h-1 rounded-full bg-foreground/15" />
              {enCours && (
                <>
                  <div className="absolute left-0 top-2 h-1 rounded-full bg-brand" style={{ width: `${position(aujourdhui)}%` }} />
                  <div className="absolute -top-9 -translate-x-1/2 text-sm font-semibold" style={{ left: `${position(aujourdhui)}%` }}>
                    {t("Aujourd'hui", "Today")}
                    <span className="mx-auto mt-1 block h-6 w-0.5 bg-brand" />
                  </div>
                </>
              )}
              {reperes.map((r, i) => (
                <div
                  key={r.nom}
                  className={`absolute top-0 flex flex-col ${
                    i === 0
                      ? "items-start"
                      : i === reperes.length - 1
                        ? "items-end text-right"
                        : // Proche de la fin, l'étiquette s'aligne à gauche du point pour ne pas chevaucher la dernière.
                          position(r.date) > 60
                          ? "-translate-x-[calc(100%-0.625rem)] items-end text-right"
                          : "-translate-x-1/2 items-center text-center"
                  }`}
                  style={i === reperes.length - 1 ? { right: 0 } : { left: `${position(r.date)}%` }}
                >
                  <span className={`h-5 w-5 rounded-full border-4 border-brand-soft ${r.date <= aujourdhui ? "bg-brand" : "bg-foreground"}`} />
                  <span className="mt-3 font-heading text-3xl font-medium">{jour(r.date, false)}</span>
                  <span className="text-muted-foreground">{r.nom}</span>
                </div>
              ))}
            </div>

            <ol className="mt-8 grid gap-5 md:mt-4 md:grid-cols-3">
              {reperes.map((r) => (
                <li key={r.nom} className="rounded-[20px] bg-background p-6">
                  <p className="font-heading text-2xl font-medium md:hidden">{jour(r.date)}</p>
                  <p className="font-semibold">{r.nom}</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{r.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pièces à préparer et loyers */}
        <section id="pieces" className="differe mx-auto max-w-[1400px] scroll-mt-24 px-5 py-20 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className={h2}>
                {t("Préparez vos pièces,", "Prepare your documents,")} <em>{t("déposez en dix minutes", "apply in ten minutes")}</em> <Etoile />
              </h2>
              <div className="mt-10 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
                <p className="rounded-[20px] border-8 border-secondary px-8 py-6 text-center">
                  <span className="block font-heading text-6xl font-medium leading-none">{pieces.length}</span>
                  <span className="mt-2 block text-sm text-muted-foreground">{t("pièces à joindre", "documents to attach")}</span>
                </p>
                <p className="text-lg leading-relaxed text-muted-foreground">
                  {t("Photographiez-les avec votre téléphone ou scannez-les : PDF, JPG ou PNG, 10 Mo maximum par fichier. Votre fiche de logement, elle, est remplie en ligne puis produite pour vous, prête à imprimer et à signer.", "Photograph or scan the documents as PDF, JPG or PNG, up to 10 MB per file. Fill in the housing form online and download it ready to print and sign.")}
                </p>
              </div>
            </div>
            <div>
              <p className="font-heading text-2xl italic leading-snug text-muted-foreground">
                {t("« Un dossier complet dès le dépôt est examiné sans attendre. »", "“Complete applications can be reviewed right away.”")}
              </p>
              <dl className="mt-8 flex flex-wrap gap-x-14 gap-y-6">
                <div>
                  <dd className="font-heading text-5xl font-medium">{fcfa(tarifs.Commune)}</dd>
                  <dt className="mt-1 text-muted-foreground">{t("Chambre collective, caution comprise", "Shared room, deposit included")}</dt>
                </div>
                <div>
                  <dd className="font-heading text-5xl font-medium">{fcfa(tarifs.Individuelle)}</dd>
                  <dt className="mt-1 text-muted-foreground">{t("Chambre individuelle, caution comprise", "Single room, deposit included")}</dt>
                </div>
              </dl>
              <ul className="mt-8 flex flex-col gap-3 border-t border-border pt-8">
                {pieces.map((p) => (
                  <li key={p} className="flex gap-3 text-[17px]">
                    <Check className="mt-1 h-5 w-5 shrink-0 text-brand" strokeWidth={2.5} />
                    {p}
                  </li>
                ))}
              </ul>
              <Link href="/etudiant/demande" className={`${btnNoir} mt-9`}>
                {t("Commencer ma demande", "Start my application")}
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </section>

        {/* Campus en 3D, si l'administrateur l'a activé */}
        {options.maquette3d && (
        <section id="campus" className="mx-auto max-w-[1400px] scroll-mt-24 px-5 pb-20 lg:px-10">
          <h2 className={h2}>
            {t("Repérez", "Find")} <em>{t("votre bâtiment", "your building")}</em> <Etoile />
          </h2>
          <p className="mb-8 mt-3 text-lg text-muted-foreground">{t("Sélectionnez un bâtiment pour le voir de près, étage par étage.", "Select a building to explore it floor by floor.")}</p>
          <CampusCanvas3DLazy registre={batiments} />
        </section>
        )}

        {/* Actualités */}
        {actualites.length > 0 && (
          <section className="differe mx-auto max-w-[1400px] px-5 pb-20 lg:px-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className={h2}>{t("Actualités", "Residence")} <em>{t("des cités", "news")}</em> <Etoile /></h2>
              <Link href="/actualites" className="text-sm font-medium text-brand hover:underline">{t("Toutes les actualités", "All news")}</Link>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {actualites.map((a) => (
                <Link key={a.titre} href="/actualites" className="flex flex-col rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent">
                  <span className="w-fit rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand">{s(a.categorie)}</span>
                  <h3 className="mt-2 font-semibold leading-snug">{a.titre}</h3>
                  <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{a.resume}</p>
                  <span className="mt-3 text-[11px] text-muted-foreground/70">{jour(String(a.date_publication).slice(0, 10))}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Questions fréquentes */}
        <section id="questions" className="differe mx-auto max-w-3xl scroll-mt-24 px-5 pb-20">
          <h2 className={`${h2} text-center`}>
            {t("Questions", "Frequently asked")} <em>{t("fréquentes", "questions")}</em> <Etoile />
          </h2>
          <div className="mt-10">
            {questions.map(([q, r]) => (
              <details key={q} className="group border-b border-border py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
                  {q}
                  <span className="text-3xl font-light leading-none text-brand transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-[65ch] leading-relaxed text-muted-foreground">{r}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Bloc sombre de clôture */}
        <section className="facade relative mx-3 mb-6 overflow-hidden rounded-[28px] px-6 py-20 text-center text-white sm:mx-5 lg:mx-10 lg:rounded-[40px] lg:py-28">
          <h2 className="mx-auto max-w-3xl font-heading text-5xl font-medium leading-[1.05] sm:text-6xl lg:text-7xl">
            {t("Une fois logé, tout se règle", "Once you move in, manage everything")} <em className="text-brand">{t("depuis votre espace", "in your student portal")}</em> <Etoile />
          </h2>
          <ul className="mx-auto mt-12 grid max-w-5xl gap-8 text-left md:grid-cols-3">
            {[
              { icon: RefreshCw, nom: t("Renouveler sa chambre", "Renew your room"), detail: t("Confirmez en fin d'année que vous gardez votre chambre, sans refaire de dossier.", "Confirm at the end of the year that you are keeping your room, without reapplying.") },
              { icon: Wrench, nom: t("Signaler une panne", "Report a maintenance issue"), detail: t("Fuite, électricité, serrure : le concierge de votre bâtiment est prévenu aussitôt.", "Leaks, electrical faults or broken locks: your caretaker is notified right away.") },
              { icon: ShieldCheck, nom: t("Garder ses reçus", "Keep your receipts"), detail: t("Chaque paiement produit un reçu vérifiable grâce à son code de validation.", "Every payment comes with a receipt you can verify using its code.") },
            ].map((s) => (
              <li key={s.nom} className="border-t border-white/20 pt-6">
                <s.icon className="h-7 w-7 text-brand" strokeWidth={1.5} />
                <p className="mt-4 text-xl font-semibold">{s.nom}</p>
                <p className="mt-2 leading-relaxed text-white/70">{s.detail}</p>
              </li>
            ))}
          </ul>
          <Link
            href={espace}
            className="mt-12 inline-flex items-center gap-2 rounded-[10px] bg-brand px-8 py-4 text-[15px] font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {user ? t("Ouvrir mon espace", "Open my portal") : libelleEspace}
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          </Link>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-10 sm:flex-row sm:justify-between lg:px-10">
        <div className="flex items-center gap-4">
          { }
          <img src="/blason-uy1.png" alt="" className="h-20 w-auto rounded-md bg-white p-1" />
          <div>
            <p className="font-heading text-2xl font-medium">{t("Direction du Centre des Œuvres Universitaires", "University Student Services Directorate")}</p>
            <p className="mt-1 text-muted-foreground">{t("Université de Yaoundé I, campus de Ngoa-Ekellé, République du Cameroun", "University of Yaoundé I, Ngoa-Ekellé campus, Republic of Cameroon")}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <Link href="/etudiant" className="font-medium hover:text-brand">{t("Espace étudiant", "Student portal")}</Link>
          <Link href="/actualites" className="font-medium hover:text-brand">{t("Actualités des cités", "Residence news")}</Link>
          <Link href="/verification" className="font-medium hover:text-brand">{t("Vérifier un reçu", "Verify a receipt")}</Link>
          <Link href="/dcou" className="text-muted-foreground hover:text-brand">{t("Accès du personnel", "Staff portal")}</Link>
        </div>
      </footer>
    </div>
  )
}
