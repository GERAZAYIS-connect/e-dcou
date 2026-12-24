"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { useSession } from "@/lib/client/stores"
import { api, errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { ACTUALITE_CATEGORIES, type ActualiteItem, type ActualitesGestion } from "@/lib/types"
import { Eye, EyeOff, Newspaper, Pencil, Plus, Trash2 } from "lucide-react"

type Formulaire = { id?: string; titre: string; resume: string; contenu: string; categorie: string; batiment: string; publie: boolean }

const vide: Formulaire = { titre: "", resume: "", contenu: "", categorie: "Site", batiment: "", publie: true }
const categoriesEn: Record<(typeof ACTUALITE_CATEGORIES)[number], string> = {
  Site: "Website",
  Cité: "Residence",
  Activité: "Activity",
  Administration: "Administration",
  Sécurité: "Safety",
}

export default function ActualitesAdminPage() {
  const { t, intl } = useI18n()
  const categorieLabel = (categorie: string) =>
    t(categorie, Object.hasOwn(categoriesEn, categorie) ? categoriesEn[categorie as keyof typeof categoriesEn] : categorie)
  const formatDate = (date: string) => new Date(date.replace(" ", "T") + "Z")
    .toLocaleDateString(intl, { day: "2-digit", month: "long", year: "numeric" })
  const { user } = useSession()
  const [data, setData] = useState<ActualitesGestion | null>(null)
  const [form, setForm] = useState<Formulaire | null>(null)
  const [aSupprimer, setASupprimer] = useState<ActualiteItem | null>(null)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const charger = () =>
    api<ActualitesGestion>("/actualites/gestion")
      .then(setData)
      .catch((e) => setRetour({ type: "error", message: errorMessage(e) }))

  useEffect(() => { void charger() }, [])

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      const body = { ...form, batiment: form.batiment || undefined }
      if (form.id) await api(`/actualites/${form.id}`, { method: "PATCH", body })
      else await api("/actualites", { body })
      setRetour({ type: "success", message: form.id ? t("Actualité mise à jour.", "News post updated.") : t("Actualité publiée.", "News post published.") })
      setForm(null)
      await charger()
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
  }

  const basculer = async (a: ActualiteItem) => {
    try {
      await api(`/actualites/${a.id}`, { method: "PATCH", body: { publie: !a.publie } })
      await charger()
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
  }

  const supprimer = async () => {
    if (!aSupprimer) return
    try {
      await api(`/actualites/${aSupprimer.id}`, { method: "DELETE" })
      setRetour({ type: "success", message: t("Actualité supprimée.", "News post deleted.") })
      setASupprimer(null)
      await charger()
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
  }

  const peutSupprimer = user?.role === "ADMIN" || user?.role === "GESTIONNAIRE"
  const concierge = user?.role === "CONCIERGE"
  const nombre = data?.items.length ?? 0

  return (
    <DcouShell title={t("Actualités", "News")} subtitle={t("Publiez les informations du site, des cités et des activités", "Publish website, residence and activity updates")}>
      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {t(`${nombre} actualité(s) · les publiées sont visibles sur la page publique.`, `${nombre} ${nombre === 1 ? "post" : "posts"} · Published posts appear on the public page.`)}
        </p>
        <button onClick={() => setForm({ ...vide })} className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
          <Plus className="h-3.5 w-3.5" />{t("Nouvelle actualité", "New post")}
        </button>
      </div>

      {data && data.items.length === 0 ? (
        <EmptyState icon={Newspaper} title={t("Aucune actualité", "No news posts")} description={t("Publiez la première information de la cité.", "Publish the first residence update.")} />
      ) : (
        <div className="flex flex-col gap-2">
          {data?.items.map((a) => (
            <article key={a.id} className="flex flex-wrap items-start gap-3 rounded-3xl border border-border bg-card p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-secondary"><Newspaper className="h-5 w-5 text-brand" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold">{a.titre}</h2>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">{categorieLabel(a.categorie)}</span>
                  {a.batiment && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">{t("Bât.", "Bldg.")} {a.batiment}</span>}
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${a.publie ? "bg-brand/15 text-brand" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>{a.publie ? t("Publiée", "Published") : t("Brouillon", "Draft")}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{a.resume}</p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">{a.auteur} · {formatDate(a.datePublication)}</p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => basculer(a)} aria-label={a.publie ? t("Dépublier", "Unpublish") : t("Publier", "Publish")} title={a.publie ? t("Dépublier", "Unpublish") : t("Publier", "Publish")} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent">
                  {a.publie ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button onClick={() => setForm({ id: a.id, titre: a.titre, resume: a.resume, contenu: a.contenu, categorie: a.categorie, batiment: a.batiment ?? "", publie: a.publie })} aria-label={t("Modifier", "Edit")} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent">
                  <Pencil className="h-4 w-4" />
                </button>
                {peutSupprimer && (
                  <button onClick={() => setASupprimer(a)} aria-label={t("Supprimer", "Delete")} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={form?.id ? t("Modifier l'actualité", "Edit news post") : t("Nouvelle actualité", "New post")} maxWidth="lg">
        {form && (
          <form onSubmit={enregistrer} className="flex flex-col gap-3">
            <Field label={t("Titre", "Title")}><input required value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} className={inputClass} /></Field>
            <Field label={t("Résumé", "Summary")}><input required value={form.resume} onChange={(e) => setForm({ ...form, resume: e.target.value })} className={inputClass} /></Field>
            <Field label={t("Contenu", "Content")}><textarea required rows={5} value={form.contenu} onChange={(e) => setForm({ ...form, contenu: e.target.value })} className={`${inputClass} resize-none`} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Catégorie", "Category")}>
                <select value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })} className={inputClass}>
                  {ACTUALITE_CATEGORIES.map((x) => <option key={x} value={x}>{categorieLabel(x)}</option>)}
                </select>
              </Field>
              <Field label={t("Bâtiment (facultatif)", "Building (optional)")}>
                <select value={form.batiment} onChange={(e) => setForm({ ...form, batiment: e.target.value })} disabled={concierge} className={inputClass}>
                  <option value="">{t("Toute la cité", "Entire residence")}</option>
                  {data?.batiments.map((b) => {
                    const defaut = `Bâtiment ${b.code}`
                    return <option key={b.code} value={b.code}>{t(`${defaut} · ${b.nom}`, b.nom === defaut ? `Building ${b.code}` : `Building ${b.code} · ${b.nom}`)}</option>
                  })}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={form.publie} onChange={(e) => setForm({ ...form, publie: e.target.checked })} />
              {t("Publier immédiatement", "Publish immediately")}
            </label>
            <PrimaryButton type="submit" className="mt-1">{t("Enregistrer", "Save")}</PrimaryButton>
          </form>
        )}
      </ModalDialog>

      <ModalDialog isOpen={!!aSupprimer} onClose={() => setASupprimer(null)} title={t("Supprimer l'actualité", "Delete news post")} maxWidth="sm">
        {aSupprimer && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{t("Supprimer définitivement « ", "Permanently delete “")}<strong className="text-foreground">{aSupprimer.titre}</strong>{t(" » ?", "”?")}</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setASupprimer(null)} className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">{t("Annuler", "Cancel")}</button>
              <button onClick={supprimer} className="rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-white">{t("Supprimer", "Delete")}</button>
            </div>
          </div>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
