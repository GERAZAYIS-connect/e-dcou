import fs from "node:fs"
import path from "node:path"
import Link from "next/link"
import {
  ArrowUpRight, Building2, CalendarDays, Check, CreditCard, FileUp, FolderSearch, KeyRound, RefreshCw, Scale,
  ShieldCheck, Wrench,
} from "lucide-react"
import { CampusCanvas3DLazy } from "@/components/three/campus-canvas-lazy"
import { db } from "@/lib/server/db"
import { campagneEstOuverte, dateDuJour, getParametres, listBatiments } from "@/lib/server/domain"

// Les dates, les loyers et les places libres sont lus en base à chaque visite.
export const dynamic = "force-dynamic"

const jour = (iso: string, annee = true) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}), timeZone: "Africa/Douala",
  })
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`

/** Astérisque orange : la signature graphique des titres. */
function Etoile({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`inline-block h-[0.6em] w-[0.6em] text-brand ${className}`}>
      <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  )
}

const pieces = [
  "Carte nationale d'identité, recto et verso",
  "Acte de naissance, copie certifiée conforme",
  "Reçu de préinscription (nouveaux) ou des droits universitaires (anciens)",
  "Deux photos 4×4 récentes",
]

const btnNoir =
  "inline-flex items-center justify-center gap-2 rounded-[10px] bg-primary px-6 py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand hover:text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
const btnContour =
  "inline-flex items-center justify-center gap-2 rounded-[10px] border border-foreground px-6 py-3 text-sm font-medium transition-colors hover:border-brand hover:bg-brand hover:text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
const h2 = "font-heading text-4xl font-medium leading-[1.1] sm:text-5xl lg:text-[3.5rem]"

export default function Home() {
  const d = db()
  const { campagne, tarifs, options } = getParametres(d)
  const batiments = listBatiments(d)
  const cites = [...new Set(batiments.map((b) => b.cite))].map((nom) => ({ nom, batiments: batiments.filter((b) => b.cite === nom) }))
  const libres = batiments.reduce((s, b) => s + Math.max(0, b.total - b.occupe), 0)
  // Une photo des cités déposée dans public/hero.jpg remplace la trame de façade du bandeau.
  const photo = fs.existsSync(path.join(process.cwd(), "public", "hero.jpg"))
  const actualites = d.all("SELECT titre, resume, categorie, date_publication FROM actualites WHERE publie = 1 ORDER BY date_publication DESC, id DESC LIMIT 3")

  const aujourdhui = dateDuJour()
  const ouvert = campagneEstOuverte(campagne)
  const etat = ouvert
    ? `Jusqu'au ${jour(campagne.dateFin, false)}`
    : aujourdhui < campagne.dateDebut && campagne.depotOuvert
      ? `Ouverture le ${jour(campagne.dateDebut, false)}`
      : "Fermés pour cette campagne"

  // Frise : chaque repère est placé à sa date entre l'ouverture et l'échéance de paiement.
  const t = (iso: string) => new Date(`${iso}T12:00:00Z`).getTime()
  const debut = t(campagne.dateDebut)
  const duree = Math.max(1, t(campagne.echeancePaiement) - debut)
  const position = (iso: string) => Math.min(100, Math.max(0, ((t(iso) - debut) / duree) * 100))
  const reperes = [
    { date: campagne.dateDebut, nom: "Ouverture des dépôts", detail: "Créez votre compte et déposez votre demande en ligne." },
    { date: campagne.dateFin, nom: "Clôture des dépôts", detail: "Passé ce jour, aucune nouvelle demande n'est acceptée." },
    { date: campagne.echeancePaiement, nom: "Date limite de paiement", detail: "Le loyer annuel doit être réglé pour conserver la chambre." },
  ]
  const enCours = aujourdhui >= campagne.dateDebut && aujourdhui <= campagne.echeancePaiement

  const raccourcis = [
    { nom: "Déposer une demande", icon: FileUp, href: "/etudiant/demande" },
    { nom: "Suivre mon dossier", icon: FolderSearch, href: "/etudiant/dossier" },
    { nom: "Payer mon loyer", icon: CreditCard, href: "/etudiant/paiement" },
    { nom: "Renouveler ma chambre", icon: RefreshCw, href: "/etudiant/renouvellement" },
    { nom: "Signaler une panne", icon: Wrench, href: "/etudiant/signalement" },
    { nom: "Activités des cités", icon: CalendarDays, href: "/etudiant/activites" },
    { nom: "Déposer un recours", icon: Scale, href: "/etudiant/recours" },
    { nom: "Vérifier un reçu", icon: ShieldCheck, href: "/verification" },
  ]

  const etapes = [
    {
      icon: FileUp, nom: "Déposez votre dossier", href: "/etudiant/demande", lien: "Déposer ma demande",
      detail: "Créez votre compte avec votre matricule, remplissez la fiche de logement en ligne, choisissez la cité et le type de chambre, puis joignez vos pièces.",
    },
    {
      icon: FolderSearch, nom: "Suivez la décision", href: "/etudiant/dossier", lien: "Suivre mon dossier",
      detail: "Vos pièces sont contrôlées, puis la commission délibère. Si votre dossier est retenu, une chambre vous est attribuée automatiquement.",
    },
    {
      icon: KeyRound, nom: "Payez et emménagez", href: "/etudiant/paiement", lien: "Payer mon loyer",
      detail: options.paiementMomo
        ? "Réglez par MTN Mobile Money, Orange Money ou au guichet, puis présentez votre reçu au concierge de votre bâtiment."
        : "Réglez au guichet, déclarez le versement en ligne, puis présentez votre reçu au concierge de votre bâtiment.",
    },
  ]

  const questions = [
    ["Qui peut demander une chambre ?", "Tout étudiant inscrit ou préinscrit dans une faculté ou une école de l'Université de Yaoundé I et disposant d'un matricule. Une seule demande est acceptée par étudiant et par campagne."],
    ["Comment les dossiers sont-ils départagés ?", "La commission d'attribution tient compte du statut de boursier, de l'éloignement du domicile familial, de l'année d'étude et de la situation sociale. La décision est prise à la majorité des membres présents."],
    ["Mon dossier a été refusé, que faire ?", "Le motif du refus est indiqué dans votre espace. Vous pouvez déposer un recours motivé, une seule fois ; il est réexaminé par la commission."],
    ["Je peux payer en plusieurs fois ?", `Oui. Vous pouvez verser le loyer en plusieurs paiements, tant que la totalité est réglée avant le ${jour(campagne.echeancePaiement)}. Chaque paiement donne lieu à un reçu.`],
    ["Je loge déjà en cité, dois-je refaire une demande ?", "Non. Les résidents confirment leur renouvellement depuis leur espace. Il est validé automatiquement si le loyer est soldé et que vous gardez la même chambre."],
    ["Une panne dans ma chambre ou mon bâtiment ?", "Signalez-la depuis votre espace, avec une photo si possible. Le concierge de votre bâtiment reçoit le signalement et vous êtes prévenu quand il est résolu."],
  ]

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] items-center gap-8 px-5 py-4 lg:px-10">
          <Link href="/" className="flex items-center gap-2.5">
            { }
            <img src="/blason-uy1.png" alt="Blason de l'Université de Yaoundé I" className="h-12 w-auto rounded-md bg-white p-0.5" />
            <span className="flex flex-col leading-none">
              <span className="font-heading text-2xl font-medium">Cités UY1</span>
              <span className="text-[11px] text-muted-foreground">Œuvres universitaires</span>
            </span>
          </Link>
          <nav aria-label="Sections de la page" className="hidden items-center gap-8 text-[15px] font-medium lg:flex">
            <a href="#demarches" className="hover:text-brand">Démarches</a>
            <a href="#cites" className="hover:text-brand">Cités</a>
            <a href="#calendrier" className="hover:text-brand">Calendrier</a>
            <a href="#pieces" className="hover:text-brand">Pièces</a>
            <a href="#questions" className="hover:text-brand">Questions</a>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/etudiant" className={`${btnContour} !py-2.5`}>
              Tableau de bord
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Bandeau : bloc arrondi, titre centré, barre de repères */}
        <section
          className="facade relative mx-3 overflow-hidden rounded-[28px] px-5 pb-16 pt-20 text-white sm:mx-5 lg:mx-10 lg:rounded-[40px] lg:pb-24 lg:pt-28"
          style={photo ? { backgroundImage: "linear-gradient(rgb(0 0 0 / 0.55), rgb(0 0 0 / 0.55)), url(/hero.jpg)", backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          <span aria-hidden="true" className="absolute -left-10 -top-10 h-32 w-32 rounded-full bg-brand lg:h-44 lg:w-44" />
          <span aria-hidden="true" className="absolute -bottom-12 -right-8 h-28 w-28 rotate-12 rounded-[2rem] bg-brand lg:h-40 lg:w-40" />
          <div className="relative mx-auto max-w-5xl text-center">
            <h1 className="text-[2.9rem] leading-[1.02] sm:text-7xl lg:text-[6.5rem]">
              <Etoile className="mr-3 align-baseline" />
              Trouvez votre chambre en cité universitaire
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-white/85">
              {libres} lits encore libres dans {batiments.length} bâtiments de l&apos;Université de Yaoundé I. Campagne {campagne.annee}.
            </p>

            <dl className="mx-auto mt-10 grid max-w-4xl overflow-hidden rounded-[20px] bg-white text-left text-black shadow-2xl sm:grid-cols-3 sm:items-stretch">
              <div className="border-b border-black/10 px-6 py-4 sm:border-b-0 sm:border-r">
                <dt className="text-sm text-black/55">Chambre collective</dt>
                <dd className="mt-0.5 font-medium">{fcfa(tarifs.Commune)} par an</dd>
              </div>
              <div className="border-b border-black/10 px-6 py-4 sm:border-b-0 sm:border-r">
                <dt className="text-sm text-black/55">Chambre individuelle</dt>
                <dd className="mt-0.5 font-medium">{fcfa(tarifs.Individuelle)} par an</dd>
              </div>
              <div className="px-6 py-4">
                <dt className="text-sm text-black/55">Dépôt des dossiers</dt>
                <dd className="mt-0.5 font-medium">{etat}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Accès rapides */}
        <section className="mx-auto max-w-[1400px] px-5 pt-14 lg:px-10">
          <h2 className="text-xl font-semibold">Que voulez-vous faire ?</h2>
          <ul className="mt-6 flex flex-wrap gap-3 border-b border-border pb-14">
            {raccourcis.map((r) => (
              <li key={r.nom}>
                <Link
                  href={r.href}
                  className="flex items-center gap-2.5 rounded-full bg-secondary px-5 py-3 text-[15px] font-medium transition-colors hover:bg-brand hover:text-brand-foreground"
                >
                  <r.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  {r.nom}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Démarches : trois temps, donc numérotés */}
        <section id="demarches" className="differe mx-auto max-w-[1400px] scroll-mt-24 px-5 py-20 lg:px-10">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className={h2}>
              Comment obtenir <em>votre chambre</em> <Etoile />
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">Trois étapes, toutes en ligne, sans file d&apos;attente au guichet.</p>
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
                Les cités et <em>leurs bâtiments</em> <Etoile />
              </h2>
              <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
                Chaque bâtiment a son concierge : il vous remet les clés, contrôle votre reçu et suit les pannes que vous signalez.
              </p>
            </div>
            {options.maquette3d && (
              <a href="#campus" className={btnNoir}>
                Voir le campus en 3D
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </a>
            )}
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {cites.map((cite) => {
              const reste = cite.batiments.reduce((s, b) => s + Math.max(0, b.total - b.occupe), 0)
              return (
                <article key={cite.nom} className="facade flex flex-col overflow-hidden rounded-[30px] p-3 text-white">
                  <div className="flex items-start justify-between gap-4 px-5 pb-16 pt-6 lg:px-7">
                    <div>
                      <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold">
                        {reste ? "Places disponibles" : "Complet"}
                      </span>
                      <h3 className="mt-4 font-heading text-4xl font-medium">{cite.nom}</h3>
                    </div>
                    <p className="text-right">
                      <span className="font-heading text-5xl font-medium">{reste}</span>
                      <span className="block text-sm text-white/70">lits libres</span>
                    </p>
                  </div>
                  <div className="rounded-[22px] bg-white px-5 py-2 text-black lg:px-6">
                    <table className="w-full text-left text-[15px]">
                      <thead className="text-sm text-black/55">
                        <tr className="border-b border-black/10">
                          <th className="py-3 pr-3 font-normal">Bâtiment</th>
                          <th className="py-3 pr-3 font-normal">Chambres</th>
                          <th className="py-3 pr-3 font-normal">Concierge</th>
                          <th className="py-3 text-right font-normal">Libres</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cite.batiments.map((b) => (
                          <tr key={b.code} className="border-b border-black/10 last:border-0">
                            <td className="py-3 pr-3 font-heading text-2xl font-medium">{b.code}</td>
                            <td className="py-3 pr-3">{b.type}s</td>
                            <td className="py-3 pr-3">{b.concierge}</td>
                            <td className="py-3 text-right font-semibold">{Math.max(0, b.total - b.occupe) || "Complet"}</td>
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
              Les dates <em>à retenir</em> <Etoile />
            </h2>
            <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
              La commission se réunit par séances entre l&apos;ouverture et la clôture. Chaque avancée de votre dossier vous est
              notifiée dans votre espace.
            </p>

            <div className="relative mt-20 hidden h-28 md:block" aria-hidden="true">
              <div className="absolute inset-x-0 top-2 h-1 rounded-full bg-foreground/15" />
              {enCours && (
                <>
                  <div className="absolute left-0 top-2 h-1 rounded-full bg-brand" style={{ width: `${position(aujourdhui)}%` }} />
                  <div className="absolute -top-9 -translate-x-1/2 text-sm font-semibold" style={{ left: `${position(aujourdhui)}%` }}>
                    Aujourd&apos;hui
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
                Préparez vos pièces, <em>déposez en dix minutes</em> <Etoile />
              </h2>
              <div className="mt-10 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
                <p className="rounded-[20px] border-8 border-secondary px-8 py-6 text-center">
                  <span className="block font-heading text-6xl font-medium leading-none">{pieces.length}</span>
                  <span className="mt-2 block text-sm text-muted-foreground">pièces à joindre</span>
                </p>
                <p className="text-lg leading-relaxed text-muted-foreground">
                  Photographiez-les avec votre téléphone ou scannez-les : PDF, JPG ou PNG, 10 Mo maximum par fichier. Votre fiche de
                  logement, elle, est remplie en ligne puis produite pour vous, prête à imprimer et à signer.
                </p>
              </div>
            </div>
            <div>
              <p className="font-heading text-2xl italic leading-snug text-muted-foreground">
                « Un dossier complet dès le dépôt est examiné sans attendre. »
              </p>
              <dl className="mt-8 flex flex-wrap gap-x-14 gap-y-6">
                <div>
                  <dd className="font-heading text-5xl font-medium">{fcfa(tarifs.Commune)}</dd>
                  <dt className="mt-1 text-muted-foreground">Chambre collective, caution comprise</dt>
                </div>
                <div>
                  <dd className="font-heading text-5xl font-medium">{fcfa(tarifs.Individuelle)}</dd>
                  <dt className="mt-1 text-muted-foreground">Chambre individuelle, caution comprise</dt>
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
                Commencer ma demande
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </section>

        {/* Campus en 3D, si l'administrateur l'a activé */}
        {options.maquette3d && (
        <section id="campus" className="mx-auto max-w-[1400px] scroll-mt-24 px-5 pb-20 lg:px-10">
          <h2 className={h2}>
            Repérez <em>votre bâtiment</em> <Etoile />
          </h2>
          <p className="mb-8 mt-3 text-lg text-muted-foreground">Sélectionnez un bâtiment pour le voir de près, étage par étage.</p>
          <CampusCanvas3DLazy registre={batiments} />
        </section>
        )}

        {/* Actualités */}
        {actualites.length > 0 && (
          <section className="differe mx-auto max-w-[1400px] px-5 pb-20 lg:px-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className={h2}>Actualités <em>des cités</em> <Etoile /></h2>
              <Link href="/actualites" className="text-sm font-medium text-brand hover:underline">Toutes les actualités</Link>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {actualites.map((a) => (
                <Link key={a.titre} href="/actualites" className="flex flex-col rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent">
                  <span className="w-fit rounded-full bg-brand/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand">{a.categorie}</span>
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
            Questions <em>fréquentes</em> <Etoile />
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
            Une fois logé, tout se règle <em className="text-brand">depuis votre espace</em> <Etoile />
          </h2>
          <ul className="mx-auto mt-12 grid max-w-5xl gap-8 text-left md:grid-cols-3">
            {[
              { icon: RefreshCw, nom: "Renouveler sa chambre", detail: "Confirmez en fin d'année que vous gardez votre chambre, sans refaire de dossier." },
              { icon: Wrench, nom: "Signaler une panne", detail: "Fuite, électricité, serrure : le concierge de votre bâtiment est prévenu aussitôt." },
              { icon: ShieldCheck, nom: "Garder ses reçus", detail: "Chaque paiement produit un reçu vérifiable grâce à son code de validation." },
            ].map((s) => (
              <li key={s.nom} className="border-t border-white/20 pt-6">
                <s.icon className="h-7 w-7 text-brand" strokeWidth={1.5} />
                <p className="mt-4 text-xl font-semibold">{s.nom}</p>
                <p className="mt-2 leading-relaxed text-white/70">{s.detail}</p>
              </li>
            ))}
          </ul>
          <Link
            href="/etudiant"
            className="mt-12 inline-flex items-center gap-2 rounded-[10px] bg-brand px-8 py-4 text-[15px] font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Ouvrir mon espace étudiant
            <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
          </Link>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 py-10 sm:flex-row sm:justify-between lg:px-10">
        <div className="flex items-center gap-4">
          { }
          <img src="/blason-uy1.png" alt="" className="h-20 w-auto rounded-md bg-white p-1" />
          <div>
            <p className="font-heading text-2xl font-medium">Direction du Centre des Œuvres Universitaires</p>
            <p className="mt-1 text-muted-foreground">Université de Yaoundé I, campus de Ngoa-Ekellé, République du Cameroun</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <Link href="/etudiant" className="font-medium hover:text-brand">Espace étudiant</Link>
          <Link href="/actualites" className="font-medium hover:text-brand">Actualités des cités</Link>
          <Link href="/verification" className="font-medium hover:text-brand">Vérifier un reçu</Link>
          <Link href="/dcou" className="text-muted-foreground hover:text-brand">Accès du personnel</Link>
        </div>
      </footer>
    </div>
  )
}
