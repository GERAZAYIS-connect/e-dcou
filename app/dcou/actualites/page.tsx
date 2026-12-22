"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { useSession } from "@/lib/client/stores"
import { api, errorMessage } from "@/lib/client/api"
import { ACTUALITE_CATEGORIES, type ActualiteItem, type ActualitesGestion } from "@/lib/types"
import { Eye, EyeOff, Newspaper, Pencil, Plus, Trash2 } from "lucide-react"

type Formulaire = { id?: string; titre: string; resume: string; contenu: string; categorie: string; batiment: string; publie: boolean }

const vide: Formulaire = { titre: "", resume: "", contenu: "", categorie: "Site", batiment: "", publie: true }
const dateFr = (s: string) => new Date(s.replace(" ", "T") + "Z").toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })

export default function ActualitesAdminPage() {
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
      setRetour({ type: "success", message: form.id ? "Actualité mise à jour." : "Actualité publiée." })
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
      setRetour({ type: "success", message: "Actualité supprimée." })
      setASupprimer(null)
      await charger()
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
  }

  const peutSupprimer = user?.role === "ADMIN" || user?.role === "GESTIONNAIRE"
  const concierge = user?.role === "CONCIERGE"

  return (
    <DcouShell title="Actualités" subtitle="Publiez les informations du site, des cités et des activités">
      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{data?.items.length ?? 0} actualité(s) · les publiées sont visibles sur la page publique.</p>
        <button onClick={() => setForm({ ...vide })} className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
          <Plus className="h-3.5 w-3.5" />Nouvelle actualité
        </button>
      </div>

      {data && data.items.length === 0 ? (
        <EmptyState icon={Newspaper} title="Aucune actualité" description="Publiez la première information de la cité." />
      ) : (
        <div className="flex flex-col gap-2">
          {data?.items.map((a) => (
            <article key={a.id} className="flex flex-wrap items-start gap-3 rounded-3xl border border-border bg-card p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-secondary"><Newspaper className="h-5 w-5 text-brand" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold">{a.titre}</h2>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">{a.categorie}</span>
                  {a.batiment && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">Bât. {a.batiment}</span>}
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${a.publie ? "bg-brand/15 text-brand" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>{a.publie ? "Publiée" : "Brouillon"}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{a.resume}</p>
                <p className="mt-1 text-[10px] text-muted-foreground/70">{a.auteur} · {dateFr(a.datePublication)}</p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => basculer(a)} aria-label={a.publie ? "Dépublier" : "Publier"} title={a.publie ? "Dépublier" : "Publier"} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent">
                  {a.publie ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button onClick={() => setForm({ id: a.id, titre: a.titre, resume: a.resume, contenu: a.contenu, categorie: a.categorie, batiment: a.batiment ?? "", publie: a.publie })} aria-label="Modifier" className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent">
                  <Pencil className="h-4 w-4" />
                </button>
                {peutSupprimer && (
                  <button onClick={() => setASupprimer(a)} aria-label="Supprimer" className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={form?.id ? "Modifier l'actualité" : "Nouvelle actualité"} maxWidth="lg">
        {form && (
          <form onSubmit={enregistrer} className="flex flex-col gap-3">
            <Field label="Titre"><input required value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} className={inputClass} /></Field>
            <Field label="Résumé"><input required value={form.resume} onChange={(e) => setForm({ ...form, resume: e.target.value })} className={inputClass} /></Field>
            <Field label="Contenu"><textarea required rows={5} value={form.contenu} onChange={(e) => setForm({ ...form, contenu: e.target.value })} className={`${inputClass} resize-none`} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Catégorie">
                <select value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })} className={inputClass}>
                  {ACTUALITE_CATEGORIES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </Field>
              <Field label="Bâtiment (facultatif)">
                <select value={form.batiment} onChange={(e) => setForm({ ...form, batiment: e.target.value })} disabled={concierge} className={inputClass}>
                  <option value="">Toute la cité</option>
                  {data?.batiments.map((b) => <option key={b.code} value={b.code}>Bâtiment {b.code} · {b.nom}</option>)}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={form.publie} onChange={(e) => setForm({ ...form, publie: e.target.checked })} />
              Publier immédiatement
            </label>
            <PrimaryButton type="submit" className="mt-1">Enregistrer</PrimaryButton>
          </form>
        )}
      </ModalDialog>

      <ModalDialog isOpen={!!aSupprimer} onClose={() => setASupprimer(null)} title="Supprimer l'actualité" maxWidth="sm">
        {aSupprimer && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">Supprimer définitivement « <strong className="text-foreground">{aSupprimer.titre}</strong> » ?</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setASupprimer(null)} className="rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary">Annuler</button>
              <button onClick={supprimer} className="rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-white">Supprimer</button>
            </div>
          </div>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
