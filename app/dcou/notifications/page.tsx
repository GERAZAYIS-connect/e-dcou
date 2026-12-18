"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useNotifications } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton, Toggle } from "@/components/shared/form"
import { Bell, Mail, MessageSquare, Plus, Send, Zap } from "lucide-react"
import type { NotifCanal } from "@/lib/types"

const canaux: NotifCanal[] = ["SMS", "Email", "SMS + Email"]

export default function NotificationsPage() {
  const { notifications, triggers, cibles, envoyer, basculer } = useNotifications()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ destinataires: "", canal: "SMS + Email" as NotifCanal, sujet: "", message: "" })
  const [envoi, setEnvoi] = useState(false)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const moyenneLecture = notifications.length
    ? Math.round(notifications.reduce((s, n) => s + n.tauxLecture, 0) / notifications.length)
    : 0

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault()
    setEnvoi(true)
    try {
      const { envoyes } = await envoyer({ ...form, destinataires: form.destinataires || cibles[0] })
      setShowForm(false)
      setForm({ ...form, sujet: "", message: "" })
      setRetour({ type: "success", message: `Communication envoyée à ${envoyes} destinataire(s).` })
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
    setEnvoi(false)
  }

  return (
    <DcouShell title="Notifications & Alertes" subtitle="Communications aux étudiants et déclencheurs automatiques">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatKpiCard label="Communications envoyées" valeur={notifications.length} icon={Send} />
        <StatKpiCard label="Taux de lecture moyen" valeur={`${moyenneLecture}%`} icon={Mail} />
        <StatKpiCard
          label="Déclencheurs actifs"
          valeur={triggers.filter((t) => t.actif).length}
          unite={`/ ${triggers.length}`}
          icon={Zap}
        />
        <StatKpiCard
          label="Par SMS"
          valeur={notifications.filter((n) => n.canal.includes("SMS")).length}
          icon={MessageSquare}
        />
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className={`flex flex-col gap-3 ${triggers.length === 0 ? "lg:col-span-3" : "lg:col-span-2"}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Journal des communications
            </h3>
            <PrimaryButton onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              Nouvelle communication
            </PrimaryButton>
          </div>

          {notifications.length === 0 ? (
            <EmptyState icon={Bell} title="Aucune communication" description="Le journal est vide." />
          ) : (
            <ul className="flex flex-col gap-2">
              {notifications.map((n) => (
                <li key={n.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      {n.type}
                    </span>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {n.canal}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">{n.envoiDate}</span>
                  </div>
                  <p className="text-sm font-medium leading-snug">{n.sujet}</p>
                  {n.message && <p className="text-xs text-muted-foreground">{n.message}</p>}
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{n.destinataires}</span>
                    <span>{n.tauxLecture}% lus</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Réglage réservé à l'administration : absent pour un concierge */}
        <section hidden={triggers.length === 0} className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Déclencheurs automatiques
          </h3>
          <ul className="mt-4 flex flex-col divide-y divide-border">
            {triggers.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-medium">{t.evenement}</span>
                  <span className="text-xs text-muted-foreground">{t.canal}</span>
                </div>
                <Toggle
                  actif={t.actif}
                  label={t.evenement}
                  onChange={(actif) =>
                    basculer(t.id, actif).catch((e) => setRetour({ type: "error", message: errorMessage(e) }))
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ModalDialog
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title="Nouvelle communication"
        subtitle="Le message est déposé dans la boîte de notifications de chaque destinataire"
      >
        <form onSubmit={soumettre} className="flex flex-col gap-3 py-1">
          <Field label="Destinataires">
            <select
              value={form.destinataires || cibles[0] || ""}
              onChange={(e) => setForm({ ...form, destinataires: e.target.value })}
              className={inputClass}
            >
              {cibles.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Canal">
            <div className="flex gap-2">
              {canaux.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={form.canal === c}
                  onClick={() => setForm({ ...form, canal: c })}
                  className={`flex-1 rounded-full py-2 text-xs font-medium transition-colors ${
                    form.canal === c ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Objet">
            <input
              required
              value={form.sujet}
              onChange={(e) => setForm({ ...form, sujet: e.target.value })}
              placeholder="Ex : Coupure d'eau programmée — Bâtiment A"
              className={inputClass}
            />
          </Field>
          <Field label="Message">
            <textarea
              required
              rows={4}
              maxLength={480}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <PrimaryButton type="submit" disabled={envoi} className="mt-1">
            <Send className="h-4 w-4" strokeWidth={1.75} />
            {envoi ? "Envoi…" : "Envoyer"}
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
