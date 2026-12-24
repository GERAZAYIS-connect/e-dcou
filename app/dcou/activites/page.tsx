"use client"

import { useState } from "react"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { useActivites, useChambres, useSession } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { StatusBadge } from "@/components/shared/status-badge"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { CalendarDays, Clock, MapPin, Plus, Users } from "lucide-react"

const categories = ["Sportif", "Culturel", "Académique", "Associatif", "Annonce"]
const vide = { titre: "", categorie: "Sportif", cite: "Tous bâtiments", date: "", heure: "", capacite: 0, description: "" }
const categoriesAnglais: Record<string, string> = { Sportif: "Sports", Culturel: "Culture", Académique: "Academic", Associatif: "Student clubs", Annonce: "Announcement" }

export default function ActivitesPage() {
  const { t, intl } = useI18n()
  const { activites, associations, publier } = useActivites()
  const { batiments } = useChambres()
  // Un concierge publie pour son bâtiment uniquement.
  const concierge = useSession().user?.role === "CONCIERGE"
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(vide)
  const [retour, setRetour] = useState<{ type: "success" } | { type: "error"; detail: string } | null>(null)

  const evenements = activites.filter((a) => a.categorie !== "Annonce")
  const inscrits = evenements.reduce((s, a) => s + a.inscrits, 0)
  const places = evenements.reduce((s, a) => s + a.capacite, 0)
  const categorie = (valeur: string) => Object.hasOwn(categoriesAnglais, valeur) ? t(valeur, categoriesAnglais[valeur]) : valeur
  const lieu = (valeur: string) => {
    if (valeur === "Tous bâtiments") return t(valeur, "All buildings")
    const code = /^Bâtiment ([A-Z])$/.exec(valeur)?.[1]
    return code ? t(valeur, `Building ${code}`) : valeur
  }
  const nombre = (n: number) => n.toLocaleString(intl)

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await publier(form)
      setShowForm(false)
      setForm(vide)
      setRetour({ type: "success" })
    } catch (err) {
      setRetour({ type: "error", detail: errorMessage(err) })
    }
  }

  return (
    <DcouShell title={t("Activités & Vie des cités", "Activities & Residence Hall Life")} subtitle={t("Événements, annonces et associations", "Events, announcements and student clubs")}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatKpiCard label={t("Activités publiées", "Published activities")} valeur={nombre(activites.length)} icon={CalendarDays} />
        <StatKpiCard label={t("Participants inscrits", "Registered participants")} valeur={nombre(inscrits)} icon={Users} />
        <StatKpiCard label={t("Associations actives", "Active student clubs")} valeur={nombre(associations.filter((a) => a.actif).length)} />
        <StatKpiCard label={t("Taux de remplissage", "Registration rate")} valeur={places ? (inscrits / places).toLocaleString(intl, { style: "percent" }) : "—"} />
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.type === "success" ? t("Activité publiée : elle est visible dans l'espace étudiant.", "Activity published. It is now visible in the student portal.") : t("La publication a échoué.", "Could not publish the activity.")} detail={retour.type === "error" ? retour.detail : undefined} onDismiss={() => setRetour(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Calendrier", "Calendar")}</h3>
            <PrimaryButton onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              {t("Publier une activité", "Publish an activity")}
            </PrimaryButton>
          </div>

          {activites.length === 0 ? (
            <EmptyState icon={CalendarDays} title={t("Aucune activité", "No activities")} description={t("Publiez le premier événement.", "Publish the first event.")} />
          ) : (
            <ul className="flex flex-col gap-2">
              {activites.map((a) => {
                const pct = a.capacite > 0 ? Math.round((a.inscrits / a.capacite) * 100) : 0
                return (
                  <li key={a.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                        {categorie(a.categorie)}
                      </span>
                      <StatusBadge status={a.statut} size="sm" />
                    </div>
                    <p className="text-sm font-semibold leading-snug">{a.titre}</p>
                    <p className="text-xs text-muted-foreground">{a.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {a.date}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {a.heure}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {lieu(a.cite)}
                      </span>
                      {a.capacite > 0 && (
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {nombre(a.inscrits)}/{nombre(a.capacite)}
                        </span>
                      )}
                    </div>
                    {a.capacite > 0 && <Progress value={pct} className="h-1.5" />}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Associations", "Student clubs")}</h3>
          <ul className="mt-4 flex flex-col gap-3">
            {associations.map((a) => (
              <li key={a.nom} className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{a.nom}</span>
                <span className="text-xs text-muted-foreground">
                  {lieu(a.cite)} · {t(`${nombre(a.membres)} membre${a.membres === 1 ? "" : "s"} · Président : ${a.president}`, `${nombre(a.membres)} member${a.membres === 1 ? "" : "s"} · President: ${a.president}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ModalDialog isOpen={showForm} onClose={() => setShowForm(false)} title={t("Publier une activité ou une annonce", "Publish an activity or announcement")}>
        <form onSubmit={soumettre} className="flex flex-col gap-3 py-1">
          <Field label={t("Titre", "Title")}>
            <input
              required
              value={form.titre}
              onChange={(e) => setForm({ ...form, titre: e.target.value })}
              placeholder={t("Ex : Tournoi de basketball…", "E.g. Basketball tournament…")}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Catégorie", "Category")}>
              <select
                value={form.categorie}
                onChange={(e) => setForm({ ...form, categorie: e.target.value })}
                className={inputClass}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{categorie(c)}</option>
                ))}
              </select>
            </Field>
            <Field label={t("Lieu / public", "Location / audience")}>
              <select
                value={concierge ? batiments[0]?.nom ?? "" : form.cite}
                onChange={(e) => setForm({ ...form, cite: e.target.value })}
                className={inputClass}
              >
                {!concierge && <option value="Tous bâtiments">{lieu("Tous bâtiments")}</option>}
                {batiments.map((b) => (
                  <option key={b.code} value={b.nom}>{lieu(b.nom)}</option>
                ))}
              </select>
            </Field>
            <Field label={t("Date", "Date")}>
              <input
                required
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t("Heure", "Time")}>
              <input
                required
                type="time"
                value={form.heure}
                onChange={(e) => setForm({ ...form, heure: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          {form.categorie !== "Annonce" && (
            <Field label={t("Capacité (places)", "Capacity (places)")}>
              <input
                required
                type="number"
                min={1}
                value={form.capacite || ""}
                onChange={(e) => setForm({ ...form, capacite: Number(e.target.value) })}
                className={inputClass}
              />
            </Field>
          )}
          <Field label={t("Description", "Description")}>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <PrimaryButton type="submit" className="mt-1">
            {t("Publier", "Publish")}
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
