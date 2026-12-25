"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowUpRight, ImageIcon, ShieldCheck } from "lucide-react"
import { ActionNotification } from "@/components/shared/action-notification"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { api, errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { MAX_IMAGE_SOURCE, urlMediaAccueil, type MediaAccueil, type VueSuperadmin } from "@/lib/medias-accueil"

const bouton = "rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50"

function EmplacementPhoto({ cite, media, occupe, publier, retirer }: {
  cite: string
  media?: MediaAccueil
  occupe: boolean
  publier: (e: FormEvent<HTMLFormElement>) => void
  retirer: (cite: string, id: string) => void
}) {
  const { t } = useI18n()
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card">
      {media ? (
        <img src={urlMediaAccueil(media.id)} alt="" width={media.largeur} height={media.hauteur} loading="lazy" decoding="async" className="aspect-video h-auto w-full object-cover" />
      ) : (
        <div className="grid aspect-video place-items-center bg-secondary text-muted-foreground"><ImageIcon aria-hidden="true" /></div>
      )}
      <div className="space-y-3 p-4">
        <h3 className="font-semibold">{cite || t("Bandeau d’accueil", "Homepage banner")}</h3>
        <p className="text-sm text-muted-foreground">{media ? t("Photo publiée", "Photo published") : t("Aucune photo personnalisée", "No custom photo")}</p>
        <form onSubmit={publier}>
          <fieldset disabled={occupe} className="space-y-3">
            <input type="hidden" name="cite" value={cite} />
            <label className="block space-y-1">
              <span className="block text-sm">{t("Choisir une photo", "Choose a photo")}</span>
              <input name="file" type="file" required accept="image/jpeg,image/png,image/webp" className="block w-full text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-secondary file:px-2 file:py-1" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={bouton}>{media ? t("Remplacer", "Replace") : t("Publier", "Publish")}</button>
              {media && <button type="button" className={bouton} onClick={() => retirer(cite, media.id)}>{t("Retirer", "Remove")}</button>}
            </div>
          </fieldset>
        </form>
      </div>
    </article>
  )
}

export function ConsoleSuperadmin() {
  const { t, intl, locale } = useI18n()
  const [vue, setVue] = useState<VueSuperadmin | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  useEffect(() => {
    let active = true
    void api<VueSuperadmin>("/superadmin")
      .then((resultat) => { if (active) setVue(resultat) })
      .catch((e) => { if (active) setRetour({ type: "error", message: errorMessage(e) }) })
    return () => { active = false }
  }, [])

  async function agir(action: () => Promise<void>, succes?: string) {
    if (occupe) return
    setRetour(null)
    setOccupe(true)
    try {
      await action()
      if (succes) setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", message: errorMessage(e, locale) })
    } finally {
      setOccupe(false)
    }
  }

  function publier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const body = new FormData(form)
    const fichier = body.get("file")
    if (!(fichier instanceof File) || !fichier.size || fichier.size > MAX_IMAGE_SOURCE) {
      setRetour({ type: "error", message: t("Ajoutez une image de 3 Mo maximum.", "Choose an image up to 3 MB.") })
      return
    }
    void agir(async () => {
      setVue(await api<VueSuperadmin>("/superadmin/medias", { method: "PUT", body }))
      form.reset()
    }, t("Photo publiée sur la page d’accueil.", "Photo published on the homepage."))
  }

  function retirer(cite: string, id: string) {
    if (!window.confirm(t("Retirer cette photo de l’accueil public ?", "Remove this photo from the public homepage?"))) return
    void agir(async () => {
      setVue(await api<VueSuperadmin>("/superadmin/medias", { method: "DELETE", body: { cite, id } }))
    }, t("Photo retirée.", "Photo removed."))
  }

  const chiffres = vue && [
    [t("Comptes étudiants actifs", "Active student accounts"), vue.chiffres.etudiants],
    [t("Dossiers, toutes campagnes", "Applications across all cycles"), vue.chiffres.dossiers],
    [t("Chambres", "Rooms"), vue.chiffres.chambres],
    [t("Bâtiments", "Buildings"), vue.chiffres.batiments],
    [t("Paiements confirmés", "Confirmed payments"), vue.chiffres.paiementsConfirmes],
    [t("Signalements ouverts", "Open maintenance reports"), vue.chiffres.signalementsOuverts],
  ] as const

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <span className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"><ShieldCheck aria-hidden="true" className="size-4 text-brand" /> DCOU</span>
          <h1 className="font-heading text-4xl font-medium sm:text-5xl">{t("Superadministration", "Platform administration")}</h1>
          <p className="mt-2 text-muted-foreground">{t("Vue d’ensemble de la plateforme et gestion des photos publiques.", "Platform overview and public photo management.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitch />
          <Link href="/dcou/parametres" className={bouton}>{t("Mon compte", "My account")}</Link>
          <button type="button" disabled={occupe} className={bouton} onClick={() => void agir(async () => {
            await api("/auth/logout", { method: "POST" })
            window.location.replace("/connexion")
          })}>{t("Se déconnecter", "Sign out")}</button>
        </div>
      </header>

      {retour && <div className="mt-5"><ActionNotification {...retour} onDismiss={() => setRetour(null)} /></div>}
      {!vue && !retour && <p role="status" className="mt-8">{t("Chargement…", "Loading…")}</p>}
      {!vue && retour && <button type="button" className={`${bouton} mt-4`} onClick={() => window.location.reload()}>{t("Recharger la page", "Reload the page")}</button>}

      {vue && chiffres && (
        <>
          <section aria-labelledby="vue-ensemble" className="mt-8">
            <h2 id="vue-ensemble" className="mb-3 text-xl font-semibold">{t("Vue d’ensemble", "Overview")}</h2>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {chiffres.map(([titre, nombre]) => (
                <div key={titre} className="rounded-2xl border border-border bg-card p-4">
                  <dt className="text-sm text-muted-foreground">{titre}</dt>
                  <dd className="mt-1 font-heading text-3xl">{nombre.toLocaleString(intl)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="photos" className="mt-10">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="photos" className="text-xl font-semibold">{t("Photos de la page d’accueil", "Homepage photos")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("JPG, PNG ou WebP, 3 Mo maximum. Les photos sont compressées puis publiées immédiatement.", "JPG, PNG or WebP, up to 3 MB. Photos are compressed and published immediately.")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("Une photo de cité s’affiche dès que la cité possède un bâtiment.", "A residence photo is shown once the residence has a building.")}</p>
              </div>
              <Link href="/" prefetch={false} className={`${bouton} inline-flex items-center gap-2`}>
                {t("Voir la page d’accueil", "View homepage")} <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {["", ...vue.cites].map((cite) => (
                <EmplacementPhoto key={cite} cite={cite} media={vue.medias.find((m) => (m.cite ?? "") === cite)} occupe={occupe} publier={publier} retirer={retirer} />
              ))}
            </div>
          </section>

          <section aria-labelledby="journal-photos" className="mt-10">
            <h2 id="journal-photos" className="mb-3 text-xl font-semibold">{t("Dernières publications et suppressions", "Recent publications and removals")}</h2>
            {vue.journal.length ? (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
                {vue.journal.map((event) => (
                  <li key={event.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <span>{event.publication ? t("Photo publiée", "Photo published") : t("Photo retirée", "Photo removed")} · {event.emplacement || t("Bandeau d’accueil", "Homepage banner")}</span>
                    <time className="text-muted-foreground" dateTime={event.date.replace(" ", "T") + "Z"}>
                      {new Date(event.date.replace(" ", "T") + "Z").toLocaleString(intl, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" })}
                    </time>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">{t("Aucune modification enregistrée.", "No changes recorded.")}</p>}
          </section>
        </>
      )}
    </main>
  )
}
