"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { notifications, notifStats, notifAutomatiques } from "@/lib/mock-data"
import { ArrowUpRight, Minus, Send, MessageSquare, Mail, Smartphone, CheckCircle2, X } from "lucide-react"

const typeColor: Record<string, string> = {
  "Statut dossier": "bg-secondary text-secondary-foreground",
  Paiement: "bg-secondary text-secondary-foreground",
  Renouvellement: "bg-secondary text-secondary-foreground",
  Communication: "bg-primary text-primary-foreground",
  Maintenance: "bg-secondary text-secondary-foreground",
}

function Toggle({ actif }: { actif: boolean }) {
  return (
    <span role="switch" aria-checked={actif} className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors ${actif ? "justify-end bg-primary" : "justify-start bg-secondary"}`}>
      <span className="h-5 w-5 rounded-full bg-background shadow-sm" />
    </span>
  )
}

function NouvelleCommForm({ onClose }: { onClose: () => void }) {
  const [destinataires, setDestinataires] = useState("Tous les bâtiments")
  const [canal, setCanal] = useState<"SMS" | "Email" | "SMS + Email">("SMS + Email")
  const [sujet, setSujet] = useState("")
  const [message, setMessage] = useState("")
  const [submitted, setSubmitted] = useState(false)

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <CheckCircle2 className="h-6 w-6 text-primary" strokeWidth={2} />
        </div>
        <div>
          <p className="font-semibold">Communication envoyée</p>
          <p className="mt-0.5 text-sm text-muted-foreground">À : {destinataires} · Via {canal}</p>
        </div>
        <button onClick={onClose} className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
          Fermer
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Nouvelle communication</h3>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-muted-foreground">Destinataires</label>
        <select
          value={destinataires}
          onChange={(e) => setDestinataires(e.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:ring-1 focus:ring-primary"
        >
          <option>Tous les bâtiments</option>
          <option>Bâtiment A</option>
          <option>Bâtiment D</option>
          <option>Bâtiment G</option>
          <option>Résidents avec solde restant</option>
          <option>Membres de la commission</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-muted-foreground">Canal</label>
        <div className="flex gap-2">
          {(["SMS", "Email", "SMS + Email"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCanal(c)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${canal === c ? "bg-primary text-primary-foreground" : "border border-border bg-card hover:bg-accent"}`}
            >
              {c === "SMS" ? <Smartphone className="h-3.5 w-3.5" /> : c === "Email" ? <Mail className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-muted-foreground">Sujet</label>
        <input
          value={sujet}
          onChange={(e) => setSujet(e.target.value)}
          placeholder="Objet du message…"
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-muted-foreground">Message</label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Contenu de la communication…"
          rows={4}
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-primary"
        />
      </div>

      <button
        disabled={!sujet || !message}
        onClick={() => setSubmitted(true)}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Send className="h-4 w-4" strokeWidth={1.75} />
        Envoyer la communication
      </button>
    </div>
  )
}

export default function NotificationsPage() {
  const [showForm, setShowForm] = useState(false)

  return (
    <DcouShell title="Notifications & Alertes" subtitle="Suivi des communications · SMS, Email, Automatique">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {notifStats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-border bg-card p-4 lg:p-5">
            <p className="text-xs leading-snug text-muted-foreground">{s.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight lg:text-3xl">{s.valeur}</p>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              {s.tendance === "up" ? <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} /> : <Minus className="h-3.5 w-3.5" strokeWidth={2} />}
              <span>{s.evolution}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Historique des communications</h3>
            <button
              onClick={() => setShowForm(!showForm)}
              className="flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Send className="h-4 w-4" strokeWidth={1.75} />
              {showForm ? "Annuler" : "Nouvelle communication"}
            </button>
          </div>

          {showForm && (
            <div className="rounded-3xl border border-border bg-card p-5">
              <NouvelleCommForm onClose={() => setShowForm(false)} />
            </div>
          )}

          <ul className="flex flex-col gap-2">
            {notifications.map((n) => (
              <li key={n.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-accent sm:flex-row sm:items-start">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  {n.canal === "SMS" ? <Smartphone className="h-5 w-5" strokeWidth={1.75} /> : n.canal === "Email" ? <Mail className="h-5 w-5" strokeWidth={1.75} /> : <MessageSquare className="h-5 w-5" strokeWidth={1.75} />}
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${typeColor[n.type]}`}>{n.type}</span>
                    <span className="text-[10px] text-muted-foreground">{n.canal}</span>
                  </div>
                  <p className="text-sm font-medium leading-snug">{n.sujet}</p>
                  <p className="text-xs text-muted-foreground">À : {n.destinataires} · {n.envoiDate}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-xs font-medium text-primary">{n.tauxLecture}% lus</span>
                  <span className="text-xs text-muted-foreground">{n.statut}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 lg:h-fit">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Alertes automatiques</h3>
          <p className="mt-1 text-xs text-muted-foreground">Déclenchées automatiquement par la plateforme</p>
          <ul className="mt-4 flex flex-col divide-y divide-border">
            {notifAutomatiques.map((n) => (
              <li key={n.evenement} className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-medium">{n.evenement}</span>
                  <span className="text-xs text-muted-foreground">{n.canal}</span>
                </div>
                <Toggle actif={n.actif} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </DcouShell>
  )
}
