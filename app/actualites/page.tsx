import Link from "next/link"
import { ChevronLeft, CalendarDays, Megaphone } from "lucide-react"
import { db } from "@/lib/server/db"
import { getI18n } from "@/lib/i18n/server"
import { LanguageSwitch } from "@/components/shared/language-switch"

export const dynamic = "force-dynamic"

export default async function ActualitesPage() {
  const { t, s, intl } = await getI18n()
  const formatDate = (valeur: string) => {
    const iso = String(valeur).slice(0, 10)
    const date = new Date(`${iso}T12:00:00Z`)
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(intl, { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Douala" })
  }
  const d = db()
  const actualites = d.all(
    `SELECT a.*, u.prenom AS auteur_prenom, u.nom AS auteur_nom FROM actualites a
     LEFT JOIN users u ON u.id = a.auteur_id
     WHERE a.publie = 1 ORDER BY a.date_publication DESC, a.id DESC LIMIT 50`,
  )
  const activites = d.all("SELECT * FROM activites WHERE date >= date('now') ORDER BY date, heure LIMIT 12")

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 sm:px-5">
          <Link href="/" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ChevronLeft className="h-4 w-4" />{t("Accueil", "Home")}
          </Link>
          <h1 className="min-w-0 flex-1 font-heading text-xl sm:text-2xl">{t("Actualités des cités", "Residence news")}</h1>
          <LanguageSwitch />
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-10 lg:grid-cols-[1fr_300px]">
        <section className="flex flex-col gap-4">
          {actualites.length === 0 && <p className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{t("Aucune actualité publiée pour le moment.", "No news has been published yet.")}</p>}
          {actualites.map((a) => (
            <article key={a.id} className="rounded-3xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="rounded-full bg-brand/10 px-2 py-0.5 text-brand">{s(a.categorie)}</span>
                {a.batiment && <span className="rounded-full bg-secondary px-2 py-0.5">{t("Bâtiment", "Building")} {a.batiment}</span>}
                <span>{formatDate(a.date_publication)}</span>
              </div>
              <h2 className="mt-2 font-heading text-2xl font-medium">{a.titre}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{a.resume}</p>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-medium text-brand">{t("Lire la suite", "Read more")}</summary>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{a.contenu}</p>
              </details>
              <p className="mt-3 text-[11px] text-muted-foreground/70">{t("Publié par", "Published by")} {[a.auteur_prenom, a.auteur_nom].filter(Boolean).join(" ") || t("la DCOU", "DCOU")}</p>
            </article>
          ))}
        </section>

        <aside className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-brand" />{t("Activités à venir", "Upcoming activities")}</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {activites.length === 0 && <li className="text-xs text-muted-foreground">{t("Aucune activité programmée.", "No activities are scheduled.")}</li>}
              {activites.map((a) => (
                <li key={a.id} className="border-b border-border/60 pb-3 last:border-0 last:pb-0">
                  <p className="text-sm font-medium">{a.titre}</p>
                  <p className="text-[11px] text-muted-foreground">{formatDate(a.date)} · {a.heure} · {a.cite}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{a.description}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-3xl border border-border bg-card p-5 text-sm text-muted-foreground">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Megaphone className="h-4 w-4 text-brand" />{t("Qui publie ?", "Who publishes updates?")}</h2>
            <p className="mt-2">{t("Les responsables de la DCOU, les gestionnaires et les concierges publient les informations du site, de leur cité et des activités.", "DCOU administrators, housing officers and caretakers post updates about the site, residences and activities.")}</p>
          </section>
        </aside>
      </main>
    </div>
  )
}
