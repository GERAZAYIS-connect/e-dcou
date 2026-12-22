"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { useSession } from "@/lib/client/stores"
import { api, downloadText, errorMessage } from "@/lib/client/api"
import { documentPdf } from "@/lib/client/pdf"
import type {
  AuditDonnees, ChargeItem, CleItem, GrandLivreData, MaintenanceSlaItem, ModeleMessageItem,
  PilotageDecisionnel, RapportData, SecuriteData,
} from "@/lib/types"
import {
  BarChart3, BookOpen, ClipboardList, Download, FileText, Gauge, KeyRound, Megaphone,
  MessageSquare, Search, ShieldCheck, Wrench,
} from "lucide-react"

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`

function useCharge<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [erreur, setErreur] = useState("")
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!url) return
    let actif = true
    api<T>(url)
      .then((d) => { if (actif) { setData(d); setErreur("") } })
      .catch((e) => { if (actif) setErreur(errorMessage(e)) })
    return () => { actif = false }
  }, [url, tick])
  return { data, erreur, recharger: () => setTick((t) => t + 1) }
}

function Erreur({ message }: { message: string }) {
  return message ? <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{message}</p> : null
}

// ── Décisionnel ────────────────────────────────────────────

function Decisionnel() {
  const [annee, setAnnee] = useState("")
  const [batiment, setBatiment] = useState("")
  const qs = new URLSearchParams({ ...(annee ? { annee } : {}), ...(batiment ? { batiment } : {}) }).toString()
  const { data, erreur } = useCharge<PilotageDecisionnel>(`/pilotage/decisionnel${qs ? `?${qs}` : ""}`)

  useEffect(() => { if (data && !annee) setAnnee(data.annee) }, [data, annee])
  const maxRecette = Math.max(1, ...(data?.recettesMensuelles.map((m) => m.montant) ?? [1]))

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur} />
      <div className="flex flex-wrap gap-2">
        <select value={annee} onChange={(e) => setAnnee(e.target.value)} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
          {(data?.annees ?? []).map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={batiment} onChange={(e) => setBatiment(e.target.value)} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
          <option value="">Tous les bâtiments</option>
          {(data?.batiments ?? []).map((b) => <option key={b.code} value={b.code}>Bâtiment {b.code} · {b.nom}</option>)}
        </select>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(data?.kpis ?? []).map((k) => (
          <div key={k.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{k.label}</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{k.valeur}</p>
            {k.detail && <p className="text-[10px] text-muted-foreground">{k.detail}</p>}
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">Dossiers par statut</h3>
          <div className="mt-3 flex flex-col gap-2">
            {(data?.repartition ?? []).map((x) => (
              <div key={x.label} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{x.label}</span><strong>{x.valeur}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">Occupation par bâtiment</h3>
          <div className="mt-3 flex flex-col gap-2">
            {(data?.occupationBatiments ?? []).map((x) => (
              <div key={x.code} className="text-xs">
                <div className="flex justify-between"><span>Bât. {x.code}</span><span>{x.occupe}/{x.total}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-brand" style={{ width: `${x.total ? (x.occupe / x.total) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">Recettes mensuelles</h3>
          <div className="mt-3 flex flex-col gap-1.5">
            {(data?.recettesMensuelles ?? []).map((m) => (
              <div key={m.mois} className="flex items-center gap-2 text-[11px]">
                <span className="w-14 shrink-0 text-muted-foreground">{m.mois}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${(m.montant / maxRecette) * 100}%` }} /></div>
                <span className="w-20 text-right tabular-nums">{fcfa(m.montant)}</span>
              </div>
            ))}
            {(data?.recettesMensuelles ?? []).length === 0 && <p className="text-xs text-muted-foreground">Aucune recette.</p>}
          </div>
        </section>
      </div>
    </div>
  )
}

// ── Rapports ─────────────────────────────────────────────

const rapports = [
  ["occupation", "Occupation"], ["recettes", "Recettes"], ["creances", "Créances"], ["nominatif", "Liste nominative"], ["pv", "Procès-verbaux"],
] as const

function Rapports() {
  const [type, setType] = useState<(typeof rapports)[number][0]>("occupation")
  const [rapport, setRapport] = useState<RapportData | null>(null)
  const [erreur, setErreur] = useState("")

  const charger = async (t: typeof type) => {
    setErreur("")
    try {
      setRapport(await api<RapportData>(`/pilotage/rapports/${t}`))
      setType(t)
    } catch (e) {
      setErreur(errorMessage(e))
    }
  }
  useEffect(() => { void charger("occupation") }, [])

  const csv = rapport && [rapport.entetes, ...rapport.lignes].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")
  const exporterPdf = () => rapport && documentPdf(
    `Rapport_${rapport.titre.replace(/\s+/g, "_")}.pdf`,
    rapport.titre,
    rapport.lignes.map((l, i) => ({ titre: `Ligne ${i + 1}`, lignes: l.map((v, j): [string, string] => [rapport.entetes[j] ?? "", String(v)]) })),
    `Rapport généré le ${new Date(rapport.genereLe).toLocaleString("fr-FR")}.`,
  )

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur} />
      <div className="flex flex-wrap gap-1.5">
        {rapports.map(([cle, label]) => (
          <button key={cle} onClick={() => charger(cle)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${type === cle ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-accent"}`}>{label}</button>
        ))}
      </div>
      {rapport && (
        <section className="rounded-3xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{rapport.titre}</h3>
              <p className="text-[11px] text-muted-foreground">{rapport.lignes.length} ligne(s) · généré le {new Date(rapport.genereLe).toLocaleString("fr-FR")}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => csv && downloadText(`${rapport.titre}.csv`, "\ufeff" + csv)} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"><Download className="h-3.5 w-3.5" />CSV / Excel</button>
              <button onClick={exporterPdf} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><FileText className="h-3.5 w-3.5" />PDF</button>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead><tr className="border-b border-border text-left uppercase tracking-wider text-muted-foreground">{rapport.entetes.map((h) => <th key={h} className="px-2 py-2">{h}</th>)}</tr></thead>
              <tbody>{rapport.lignes.slice(0, 200).map((l, i) => <tr key={i} className="border-b border-border/50 last:border-0">{l.map((v, j) => <td key={j} className="px-2 py-1.5">{v}</td>)}</tr>)}</tbody>
            </table>
            {rapport.lignes.length > 200 && <p className="mt-2 text-[11px] text-muted-foreground">Aperçu limité à 200 lignes ; l’export contient tout.</p>}
          </div>
        </section>
      )}
    </div>
  )
}

// ── Grand livre ──────────────────────────────────────────

function GrandLivre() {
  const [numero, setNumero] = useState("")
  const [data, setData] = useState<GrandLivreData | null>(null)
  const [erreur, setErreur] = useState("")
  const [charge, setCharge] = useState<{ type: string; libelle: string; montant: number; echeance: string; reference: string } | null>(null)

  const charger = async () => {
    setErreur("")
    try {
      setData(await api<GrandLivreData>(`/pilotage/grand-livre/${encodeURIComponent(numero.trim())}`))
    } catch (e) {
      setErreur(errorMessage(e))
    }
  }

  const enregistrerCharge = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!charge || !data) return
    try {
      await api("/pilotage/charges", { body: { ...charge, dossier: data.dossier, echeance: charge.echeance || undefined } })
      setCharge(null)
      await charger()
    } catch (err) {
      setErreur(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur} />
      <form onSubmit={(e) => { e.preventDefault(); void charger() }} className="flex gap-2">
        <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Numéro de dossier (DCOU-2026-…)" className="h-9 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm" />
        <button type="submit" className="flex items-center gap-1 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"><Search className="h-3.5 w-3.5" />Charger</button>
      </form>
      {data && (
        <>
          <section className="grid grid-cols-3 gap-3">
            {[["Total dû", data.totalDu], ["Payé", data.totalPaye], ["Solde", data.solde]].map(([label, v]) => (
              <div key={label} className="rounded-2xl border border-border bg-card p-4"><p className="text-[11px] uppercase text-muted-foreground">{label}</p><p className={`mt-1 text-lg font-semibold ${label === "Solde" && Number(v) > 0 ? "text-destructive" : ""}`}>{fcfa(Number(v))}</p></div>
            ))}
          </section>
          <section className="rounded-3xl border border-border bg-card p-4">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Charges · {data.etudiant} ({data.chambre ?? "sans chambre"})</h3><button onClick={() => setCharge({ type: "Pénalité", libelle: "", montant: 0, echeance: "", reference: "" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Ajouter</button></div>
            <table className="mt-3 w-full text-xs">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Libellé</th><th>Type</th><th className="text-right">Montant</th><th>Statut</th><th /></tr></thead>
              <tbody>{data.charges.map((x) => <tr key={x.id} className="border-b border-border/50 last:border-0"><td className="py-2">{x.libelle}</td><td>{x.type}</td><td className="text-right">{fcfa(x.montant)}</td><td>{x.statut}</td><td className="text-right">{x.statut === "À payer" && <><button onClick={async () => { await api(`/pilotage/charges/${x.id}`, { method: "PATCH", body: { statut: "Payé" } }); await charger() }} className="text-brand">Payé</button> · <button onClick={async () => { await api(`/pilotage/charges/${x.id}`, { method: "PATCH", body: { statut: "Annulé" } }); await charger() }} className="text-destructive">Annuler</button></>}</td></tr>)}</tbody>
            </table>
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">Paiements</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{data.paiements.map((p) => <li key={p.ref} className="flex justify-between"><span>{p.date} · {p.moyen}</span><span>{fcfa(p.montant)} · {p.statut}</span></li>)}</ul></div>
            <div className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">Échéancier indicatif</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{data.echeancier.map((e) => <li key={e.echeance} className="flex justify-between"><span>{e.echeance}</span><span className={e.statut === "Payé" ? "text-brand" : ""}>{fcfa(e.montant)} · {e.statut}</span></li>)}</ul></div>
          </section>
        </>
      )}
      <ModalDialog isOpen={!!charge} onClose={() => setCharge(null)} title="Ajouter une charge" maxWidth="md">
        {charge && <form onSubmit={enregistrerCharge} className="flex flex-col gap-3">
          <Field label="Type"><select value={charge.type} onChange={(e) => setCharge({ ...charge, type: e.target.value })} className={inputClass}>{["Pénalité", "Dommage", "Caution", "Remboursement", "Ajustement", "Autre"].map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Libellé"><input required value={charge.libelle} onChange={(e) => setCharge({ ...charge, libelle: e.target.value })} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Montant"><input required type="number" min={1} value={charge.montant || ""} onChange={(e) => setCharge({ ...charge, montant: Number(e.target.value) })} className={inputClass} /></Field><Field label="Échéance"><input type="date" value={charge.echeance} onChange={(e) => setCharge({ ...charge, echeance: e.target.value })} className={inputClass} /></Field></div>
          <Field label="Référence"><input value={charge.reference} onChange={(e) => setCharge({ ...charge, reference: e.target.value })} className={inputClass} /></Field>
          <PrimaryButton type="submit">Enregistrer</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Clés ────────────────────────────────────────────────

function Cles() {
  const { data, erreur, recharger } = useCharge<CleItem[]>("/pilotage/cles")
  const [form, setForm] = useState<{ dossier: string; numeroCle: string; type: string; caution: number } | null>(null)
  const [message, setMessage] = useState("")

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      await api("/pilotage/cles", { body: form })
      setForm(null)
      setMessage("Clé remise et enregistrée.")
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur || message} />
      <div className="flex justify-end"><button onClick={() => setForm({ dossier: "", numeroCle: "", type: "Chambre", caution: 0 })} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><KeyRound className="h-3.5 w-3.5" />Remettre une clé</button></div>
      <section className="rounded-3xl border border-border bg-card p-4">
        <table className="w-full text-xs">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Étudiant</th><th>Chambre</th><th>Clé</th><th>Type</th><th>Remise</th><th>Restitution</th><th>État</th><th /></tr></thead>
          <tbody>{(data ?? []).map((k) => <tr key={k.id} className="border-b border-border/50 last:border-0"><td className="py-2">{k.etudiant}<span className="block text-[10px] text-muted-foreground">{k.dossier}</span></td><td>{k.chambre ?? "—"}</td><td>{k.numeroCle}</td><td>{k.type}</td><td>{k.remiseLe?.slice(0, 10) ?? "—"}</td><td>{k.restitutionLe?.slice(0, 10) ?? "—"}</td><td>{k.etat}</td><td className="text-right">{!k.restitutionLe && <button onClick={async () => { await api(`/pilotage/cles/${k.id}`, { method: "PATCH", body: { action: "restituer" } }); recharger() }} className="text-brand">Restituer</button>}</td></tr>)}</tbody>
        </table>
        {(data ?? []).length === 0 && <p className="py-4 text-center text-xs text-muted-foreground">Aucune clé enregistrée.</p>}
      </section>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title="Remettre une clé" maxWidth="md">
        {form && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label="Dossier"><input required value={form.dossier} onChange={(e) => setForm({ ...form, dossier: e.target.value })} className={inputClass} /></Field>
          <Field label="Numéro de clé"><input required value={form.numeroCle} onChange={(e) => setForm({ ...form, numeroCle: e.target.value })} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Type"><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>{["Chambre", "Portail", "Casier", "Autre"].map((t) => <option key={t}>{t}</option>)}</select></Field><Field label="Caution (FCFA)"><input type="number" min={0} value={form.caution} onChange={(e) => setForm({ ...form, caution: Number(e.target.value) })} className={inputClass} /></Field></div>
          <PrimaryButton type="submit">Enregistrer</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Maintenance SLA ─────────────────────────────────────

function Maintenance() {
  const { data, erreur, recharger } = useCharge<MaintenanceSlaItem[]>("/pilotage/maintenance")
  const [cible, setCible] = useState<MaintenanceSlaItem | null>(null)
  const [form, setForm] = useState({ slaCible: "", statut: "", satisfaction: 0, commentaire: "" })
  const [message, setMessage] = useState("")

  const ouvrir = (t: MaintenanceSlaItem) => {
    setCible(t)
    setForm({ slaCible: t.slaCible?.replace(" ", "T").slice(0, 16) ?? "", statut: t.statut, satisfaction: t.satisfaction ?? 0, commentaire: t.satisfactionCommentaire ?? "" })
  }
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cible) return
    try {
      await api(`/pilotage/maintenance/${cible.id}`, { method: "PATCH", body: { slaCible: form.slaCible ? form.slaCible.replace("T", " ") : undefined, statut: form.statut, satisfaction: form.satisfaction || undefined, satisfactionCommentaire: form.commentaire || undefined } })
      setCible(null)
      setMessage("Ticket mis à jour.")
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur || message} />
      <section className="rounded-3xl border border-border bg-card p-4">
        <table className="w-full text-xs">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Ticket</th><th>Bâtiment</th><th>Priorité</th><th>SLA</th><th>Statut</th><th>Satisfaction</th><th /></tr></thead>
          <tbody>{(data ?? []).map((t) => <tr key={t.id} className="border-b border-border/50 last:border-0"><td className="py-2">{t.titre}<span className="block text-[10px] text-muted-foreground">{t.creeLe}</span></td><td>{t.cite}</td><td>{t.priorite}</td><td className={t.enRetard ? "font-semibold text-destructive" : ""}>{t.slaCible ?? "—"}{t.enRetard ? " · en retard" : ""}</td><td>{t.statut}</td><td>{t.satisfaction ? `${t.satisfaction}/5` : "—"}</td><td className="text-right"><button onClick={() => ouvrir(t)} className="rounded-full border border-border px-2.5 py-1">Gérer</button></td></tr>)}</tbody>
        </table>
      </section>
      <ModalDialog isOpen={!!cible} onClose={() => setCible(null)} title={`Ticket ${cible?.id ?? ""}`} subtitle={cible?.titre} maxWidth="md">
        {cible && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label="Échéance SLA"><input type="datetime-local" value={form.slaCible} onChange={(e) => setForm({ ...form, slaCible: e.target.value })} className={inputClass} /></Field>
          <Field label="Statut"><select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })} className={inputClass}>{["Signalé", "Assigné", "En cours", "Résolu", "Fermé"].map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Satisfaction (1 à 5)"><input type="number" min={0} max={5} value={form.satisfaction} onChange={(e) => setForm({ ...form, satisfaction: Number(e.target.value) })} className={inputClass} /></Field>
          <Field label="Commentaire"><textarea value={form.commentaire} onChange={(e) => setForm({ ...form, commentaire: e.target.value })} className={`${inputClass} resize-none`} /></Field>
          <PrimaryButton type="submit">Enregistrer</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Communication ───────────────────────────────────────

function Communication() {
  const { data, erreur, recharger } = useCharge<ModeleMessageItem[]>("/pilotage/modeles")
  const [form, setForm] = useState<Partial<ModeleMessageItem> | null>(null)
  const [message, setMessage] = useState("")

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      if (form.id) await api(`/pilotage/modeles/${form.id}`, { method: "PATCH", body: form })
      else await api("/pilotage/modeles", { body: form })
      setForm(null)
      setMessage("Modèle enregistré.")
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }
  const supprimer = async (m: ModeleMessageItem) => {
    try {
      await api(`/pilotage/modeles/${m.id}`, { method: "DELETE" })
      setMessage("Modèle supprimé.")
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur || message} />
      <div className="flex justify-end"><button onClick={() => setForm({ nom: "", canal: "SMS", sujet: "", message: "" })} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><MessageSquare className="h-3.5 w-3.5" />Nouveau modèle</button></div>
      <div className="grid gap-3 md:grid-cols-2">
        {(data ?? []).map((m) => <article key={m.id} className="rounded-3xl border border-border bg-card p-4"><div className="flex items-start justify-between"><div><h3 className="text-sm font-semibold">{m.nom}</h3><p className="text-[11px] text-muted-foreground">{m.canal}</p></div><div className="flex gap-2 text-xs"><button onClick={() => setForm(m)} className="text-brand">Modifier</button><button onClick={() => supprimer(m)} className="text-destructive">Supprimer</button></div></div><p className="mt-2 text-xs font-medium">{m.sujet}</p><p className="mt-1 text-xs text-muted-foreground">{m.message}</p></article>)}
      </div>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={form?.id ? "Modifier le modèle" : "Nouveau modèle"} maxWidth="md">
        {form && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label="Nom"><input required value={form.nom ?? ""} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field>
          <Field label="Canal"><select value={form.canal ?? "SMS"} onChange={(e) => setForm({ ...form, canal: e.target.value })} className={inputClass}>{["SMS", "Email", "SMS + Email", "In-app"].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Sujet"><input required value={form.sujet ?? ""} onChange={(e) => setForm({ ...form, sujet: e.target.value })} className={inputClass} /></Field>
          <Field label="Message"><textarea required value={form.message ?? ""} onChange={(e) => setForm({ ...form, message: e.target.value })} className={`${inputClass} min-h-24 resize-none`} /></Field>
          <PrimaryButton type="submit">Enregistrer</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Sécurité & conservation ──────────────────────────────

function Securite() {
  const { data, erreur, recharger } = useCharge<SecuriteData>("/pilotage/securite")
  const [annees, setAnnees] = useState(7)
  const [anonymisation, setAnonymisation] = useState<string | null>(null)
  const [message, setMessage] = useState("")
  useEffect(() => { if (data) setAnnees(data.conservation.annees) }, [data])

  const enregistrerConservation = async () => {
    try {
      await api("/pilotage/conservation", { body: { annees } })
      setMessage("Durée de conservation enregistrée.")
      recharger()
    } catch (e) {
      setMessage(errorMessage(e))
    }
  }
  const anonymiser = async () => {
    try {
      const out = await api<{ anonymises: number }>("/pilotage/anonymiser", { body: { confirmation: anonymisation } })
      setMessage(`${out.anonymises} dossier(s) anonymisé(s).`)
      setAnonymisation(null)
      recharger()
    } catch (e) {
      setMessage(errorMessage(e))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur || message} />
      {data && (
        <>
          <section className="rounded-3xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">Matrice des permissions</h3>
            <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Section</th><th>Rôles autorisés</th></tr></thead><tbody>{data.permissions.map((p) => <tr key={p.section} className="border-b border-border/50 last:border-0"><td className="py-1.5 font-medium">{p.section}</td><td>{p.roles.join(", ")}</td></tr>)}</tbody></table></div>
          </section>
          <section className="rounded-3xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">Conservation des données</h3>
            <p className="mt-1 text-xs text-muted-foreground">{data.conservation.eligibles} dossier(s) éligible(s) à l’anonymisation (sans chambre).</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="text-xs text-muted-foreground">Conserver</label>
              <input type="number" min={1} max={50} value={annees} onChange={(e) => setAnnees(Number(e.target.value))} className="h-8 w-20 rounded-lg border border-border bg-background px-2 text-xs" />
              <span className="text-xs text-muted-foreground">ans</span>
              <button onClick={enregistrerConservation} className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent">Enregistrer</button>
              <button onClick={() => setAnonymisation("")} className="rounded-full bg-destructive px-3 py-1.5 text-xs font-medium text-white">Anonymiser…</button>
            </div>
          </section>
          <section className="rounded-3xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">Journal d’accès aux données</h3>
            <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto text-xs">{(data.acces ?? []).map((a) => <li key={a.id} className="flex justify-between gap-3 border-b border-border/40 py-1"><span>{a.createdAt} · {a.acteur}</span><span className="text-muted-foreground">{a.action} · {a.ressource}{a.reference ? ` · ${a.reference}` : ""}</span></li>)}</ul>
          </section>
        </>
      )}
      <ModalDialog isOpen={anonymisation !== null} onClose={() => setAnonymisation(null)} title="Anonymiser les anciens dossiers" maxWidth="sm">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Cette action est irréversible. Saisissez <strong className="text-foreground">ANONYMISER</strong> pour confirmer.</p>
          <input value={anonymisation ?? ""} onChange={(e) => setAnonymisation(e.target.value)} className={inputClass} />
          <button onClick={anonymiser} disabled={anonymisation !== "ANONYMISER"} className="rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Anonymiser</button>
        </div>
      </ModalDialog>
    </div>
  )
}

// ── Audit filtrable ─────────────────────────────────────

function Audit() {
  const [filtres, setFiltres] = useState({ acteur: "", action: "", module: "", dossier: "", debut: "", fin: "" })
  const [data, setData] = useState<AuditDonnees | null>(null)
  const [erreur, setErreur] = useState("")

  const charger = async () => {
    const qs = new URLSearchParams(Object.entries(filtres).filter(([, v]) => v)).toString()
    try {
      setData(await api<AuditDonnees>(`/pilotage/audit${qs ? `?${qs}` : ""}`))
      setErreur("")
    } catch (e) {
      setErreur(errorMessage(e))
    }
  }
  useEffect(() => { void charger() }, [])

  const csv = data && [["Date", "Heure", "Acteur", "Action", "Détail"], ...data.items.map((a) => [a.date, a.heure, a.acteur, a.action, a.detail])].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur} />
      <form onSubmit={(e) => { e.preventDefault(); void charger() }} className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <select value={filtres.acteur} onChange={(e) => setFiltres({ ...filtres, acteur: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-xs"><option value="">Tous les acteurs</option>{(data?.acteurs ?? []).map((a) => <option key={a}>{a}</option>)}</select>
        <input value={filtres.action} onChange={(e) => setFiltres({ ...filtres, action: e.target.value })} placeholder="Action" className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input value={filtres.module} onChange={(e) => setFiltres({ ...filtres, module: e.target.value })} placeholder="Module / mot-clé" className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input value={filtres.dossier} onChange={(e) => setFiltres({ ...filtres, dossier: e.target.value })} placeholder="Dossier" className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input type="date" value={filtres.debut} onChange={(e) => setFiltres({ ...filtres, debut: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input type="date" value={filtres.fin} onChange={(e) => setFiltres({ ...filtres, fin: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <button type="submit" className="h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground sm:col-span-3 lg:col-span-6">Filtrer</button>
      </form>
      <div className="flex justify-end"><button onClick={() => csv && downloadText("audit.csv", "\ufeff" + csv)} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"><Download className="h-3.5 w-3.5" />Exporter CSV</button></div>
      <div className="overflow-x-auto rounded-3xl border border-border bg-card"><table className="w-full min-w-[640px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">Date</th><th>Acteur</th><th>Action</th><th>Détail</th></tr></thead><tbody>{(data?.items ?? []).map((a) => <tr key={a.id} className="border-b border-border/50 last:border-0"><td className="px-3 py-1.5">{a.date} {a.heure}</td><td>{a.acteur}</td><td>{a.action}</td><td className="text-muted-foreground">{a.detail}</td></tr>)}</tbody></table></div>
    </div>
  )
}

// ── Page ────────────────────────────────────────────────

const onglets = [
  { cle: "decisionnel", label: "Décisionnel", icon: BarChart3, roles: ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"] },
  { cle: "rapports", label: "Rapports", icon: FileText, roles: ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"] },
  { cle: "grand-livre", label: "Grand livre", icon: BookOpen, roles: ["ADMIN", "GESTIONNAIRE", "COMPTABLE"] },
  { cle: "cles", label: "Clés", icon: KeyRound, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "maintenance", label: "Maintenance SLA", icon: Wrench, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "communication", label: "Communication", icon: Megaphone, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "securite", label: "Sécurité", icon: ShieldCheck, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "audit", label: "Audit", icon: ClipboardList, roles: ["ADMIN", "GESTIONNAIRE"] },
] as const

type Onglet = (typeof onglets)[number]["cle"]

export default function PilotagePage() {
  const { user } = useSession()
  const [onglet, setOnglet] = useState<Onglet>("decisionnel")
  const visibles = onglets.filter((o) => !!user && (o.roles as readonly string[]).includes(user.role))

  return (
    <DcouShell title="Pilotage administratif" subtitle="P1 · décisionnel, rapports, grand livre, clés, maintenance, communication, sécurité et audit">
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-secondary p-1">
        {visibles.map((o) => (
          <button key={o.cle} onClick={() => setOnglet(o.cle)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${onglet === o.cle ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            <o.icon className="h-3.5 w-3.5" />{o.label}
          </button>
        ))}
      </div>
      {onglet === "decisionnel" && <Decisionnel />}
      {onglet === "rapports" && <Rapports />}
      {onglet === "grand-livre" && <GrandLivre />}
      {onglet === "cles" && <Cles />}
      {onglet === "maintenance" && <Maintenance />}
      {onglet === "communication" && <Communication />}
      {onglet === "securite" && <Securite />}
      {onglet === "audit" && <Audit />}
    </DcouShell>
  )
}
