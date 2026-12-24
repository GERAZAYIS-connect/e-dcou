"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { useSession } from "@/lib/client/stores"
import { api, downloadText, errorMessage } from "@/lib/client/api"
import { csvAmount, encodeCsv } from "@/lib/client/csv"
import { documentPdf } from "@/lib/client/pdf"
import { useI18n } from "@/lib/i18n/client"
import type {
  AuditDonnees, CleItem, GrandLivreData, MaintenanceSlaItem, ModeleMessageItem,
  PilotageDecisionnel, RapportData, Role, SecuriteData,
} from "@/lib/types"
import { roleLabels } from "@/lib/types"
import {
  BarChart3, BookOpen, ClipboardList, Download, FileText, KeyRound, Megaphone,
  MessageSquare, Search, ShieldCheck, Wrench,
} from "lucide-react"

const fcfa = (n: number, intl: string) => `${n.toLocaleString(intl)} FCFA`

const labelsEn: Record<string, string> = {
  "Taux d'occupation": "Occupancy rate",
  "Recettes encaissées": "Revenue collected",
  "Créances": "Receivables",
  "Taux de rotation": "Turnover rate",
  "Délai moyen": "Average processing time",
  "dossiers transmis": "applications referred",
  "paiements confirmés": "confirmed payments",
  "reste à recouvrer": "outstanding balance",
  "dépôt → décision/attribution": "submission → decision or allocation",
  "Registre des procès-verbaux": "Committee minutes register",
  "Titre": "Title",
  "Statut": "Status",
  "Prévus": "Scheduled",
  "Traités": "Processed",
  "Retenus": "Approved",
  "Refusés": "Rejected",
  "Présents": "Present",
  "Bâtiment": "Building",
  "Nom": "Name",
  "Cité": "Residence",
  "Chambres": "Rooms",
  "Lits": "Beds",
  "Occupés": "Occupied",
  "Taux": "Rate",
  "Réf.": "Ref.",
  "Reçu": "Receipt",
  "Dossier": "Application",
  "Montant": "Amount",
  "Moyen": "Method",
  "Chambre": "Room",
  "Dû": "Due",
  "Solde": "Balance",
  "Matricule": "Student ID",
  "Pénalité": "Penalty",
  "Dommage": "Damage",
  "Caution": "Deposit",
  "Remboursement": "Refund",
  "Ajustement": "Adjustment",
  "Portail": "Gate",
  "Casier": "Locker",
  "Remise": "Issued",
  "Restituée": "Returned",
  "Perdue": "Lost",
  "Endommagée": "Damaged",
  "Signalé": "Reported",
  "Assigné": "Assigned",
  "Critique": "Critical",
  "Moyenne": "Medium",
  "banque": "Bank transfer",
}

function usePilotageLabels() {
  const { t, s, locale, intl } = useI18n()
  const label = (value: string) => t(value, Object.hasOwn(labelsEn, value) ? labelsEn[value] : s(value))
  return { t, label, locale, intl }
}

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
  const { t, label, locale, intl } = usePilotageLabels()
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
        <select aria-label={t("Année académique", "Academic year")} value={annee} onChange={(e) => setAnnee(e.target.value)} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
          {(data?.annees ?? []).map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select aria-label={t("Bâtiment", "Building")} value={batiment} onChange={(e) => setBatiment(e.target.value)} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
          <option value="">{t("Tous les bâtiments", "All buildings")}</option>
          {(data?.batiments ?? []).map((b) => {
            const defaut = `Bâtiment ${b.code}`
            return <option key={b.code} value={b.code}>{t(`${defaut} · ${b.nom}`, b.nom === defaut ? `Building ${b.code}` : `Building ${b.code} · ${b.nom}`)}</option>
          })}
        </select>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(data?.kpis ?? []).map((k) => (
          <div key={k.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label(k.label)}</p>
            <p className="mt-1 text-lg font-semibold tracking-tight">{t(k.valeur, k.valeur.replace(/^(\d+) j$/, (_, n) => `${n} ${n === "1" ? "day" : "days"}`))}</p>
            {k.detail && <p className="text-[10px] text-muted-foreground">{t(k.detail, label(k.detail)
              .replace(/^(\d+\/\d+) lits$/, "$1 beds")
              .replace(/^(\d+) libération\(s\)$/, (_, n) => `${n} ${n === "1" ? "vacancy" : "vacancies"}`))}</p>}
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">{t("Dossiers par statut", "Applications by status")}</h3>
          <div className="mt-3 flex flex-col gap-2">
            {(data?.repartition ?? []).map((x) => (
              <div key={x.label} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{label(x.label)}</span><strong>{x.valeur}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">{t("Occupation par bâtiment", "Occupancy by building")}</h3>
          <div className="mt-3 flex flex-col gap-2">
            {(data?.occupationBatiments ?? []).map((x) => (
              <div key={x.code} className="text-xs">
                <div className="flex justify-between"><span>{t("Bât.", "Bldg.")} {x.code}</span><span>{x.occupe}/{x.total}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-brand" style={{ width: `${x.total ? (x.occupe / x.total) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">{t("Recettes mensuelles", "Monthly revenue")}</h3>
          <div className="mt-3 flex flex-col gap-1.5">
            {(data?.recettesMensuelles ?? []).map((m) => (
              <div key={m.mois} className="flex items-center gap-2 text-[11px]">
                <span className="w-14 shrink-0 text-muted-foreground">{locale === "en" && /^\d{4}-\d{2}$/.test(m.mois) ? new Date(`${m.mois}-01T00:00:00Z`).toLocaleDateString(intl, { month: "short", year: "numeric", timeZone: "UTC" }) : m.mois}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${(m.montant / maxRecette) * 100}%` }} /></div>
                <span className="w-20 text-right tabular-nums">{fcfa(m.montant, intl)}</span>
              </div>
            ))}
            {(data?.recettesMensuelles ?? []).length === 0 && <p className="text-xs text-muted-foreground">{t("Aucune recette.", "No revenue recorded.")}</p>}
          </div>
        </section>
      </div>
    </div>
  )
}

// ── Rapports ─────────────────────────────────────────────

const rapports = [
  ["occupation", "Occupation", "Occupancy"], ["recettes", "Recettes", "Revenue"], ["creances", "Créances", "Receivables"], ["nominatif", "Liste nominative", "Student roster"], ["pv", "Procès-verbaux", "Meeting minutes"],
] as const

const colonnesMontants: Record<(typeof rapports)[number][0], readonly string[]> = {
  occupation: [],
  recettes: ["Montant"],
  creances: ["Dû", "Payé", "Solde"],
  nominatif: ["Dû", "Payé"],
  pv: [],
}

function Rapports() {
  const { t, label, locale, intl } = usePilotageLabels()
  const [type, setType] = useState<(typeof rapports)[number][0]>("occupation")
  const [rapport, setRapport] = useState<RapportData | null>(null)
  const [erreur, setErreur] = useState("")

  const charger = async (cle: typeof type) => {
    setErreur("")
    try {
      setRapport(await api<RapportData>(`/pilotage/rapports/${cle}`))
      setType(cle)
    } catch (e) {
      setErreur(errorMessage(e))
    }
  }
  useEffect(() => { void charger("occupation") }, [])

  const exporterCsv = () => {
    if (!rapport) return
    const montants = rapport.entetes.map((h) => colonnesMontants[type].includes(h))
    const lignes = rapport.lignes.map((l) => l.map((v, i) => montants[i] ? csvAmount(v) : v))
    downloadText(`${rapport.titre}.csv`, "\ufeff" + encodeCsv([rapport.entetes.map(label), ...lignes], { lineEnding: "\n" }))
  }
  const exporterPdf = () => rapport && documentPdf(
    `Rapport_${rapport.titre.replace(/\s+/g, "_")}.pdf`,
    titreRapport(rapport.titre),
    rapport.lignes.map((l, i) => ({
      titre: `${t("Ligne", "Row")} ${i + 1}`,
      lignes: l.map((v, j): [string, string] => [label(rapport.entetes[j] ?? ""), String(v)]),
    })),
    {
      locale,
      pied: `${t("Rapport généré le", "Report generated on")} ${new Date(rapport.genereLe).toLocaleString(t("fr-FR", intl))}.`,
    },
  )
  const titreRapport = (titre: string) => {
    const nom = rapports.find(([cle]) => cle === type)
    if (nom && titre.startsWith(`${nom[1]} `)) return t(titre, `${nom[2]}${titre.slice(nom[1].length)}`)
    return label(titre)
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur} />
      <div className="flex flex-wrap gap-1.5">
        {rapports.map(([cle, fr, en]) => (
          <button key={cle} onClick={() => charger(cle)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${type === cle ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-accent"}`}>{t(fr, en)}</button>
        ))}
      </div>
      {rapport && (
        <section className="rounded-3xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{titreRapport(rapport.titre)}</h3>
              <p className="text-[11px] text-muted-foreground">{rapport.lignes.length} {t("ligne(s) · généré le", `${rapport.lignes.length === 1 ? "row" : "rows"} · generated on`)} {new Date(rapport.genereLe).toLocaleString(intl)}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={exporterCsv} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"><Download className="h-3.5 w-3.5" />CSV / Excel</button>
              <button onClick={exporterPdf} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><FileText className="h-3.5 w-3.5" />PDF</button>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead><tr className="border-b border-border text-left uppercase tracking-wider text-muted-foreground">{rapport.entetes.map((h) => <th key={h} className="px-2 py-2">{label(h)}</th>)}</tr></thead>
              <tbody>{rapport.lignes.slice(0, 200).map((l, i) => <tr key={i} className="border-b border-border/50 last:border-0">{l.map((v, j) => <td key={j} className="px-2 py-1.5">{rapport.entetes[j] === "Statut" || rapport.entetes[j] === "Moyen" ? label(v) : v}</td>)}</tr>)}</tbody>
            </table>
            {rapport.lignes.length > 200 && <p className="mt-2 text-[11px] text-muted-foreground">{t("Aperçu limité à 200 lignes ; l’export contient tout.", "The preview shows up to 200 rows. The export includes all rows.")}</p>}
          </div>
        </section>
      )}
    </div>
  )
}

// ── Grand livre ──────────────────────────────────────────

function GrandLivre() {
  const { t, label, intl } = usePilotageLabels()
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
        <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder={t("Numéro de dossier (DCOU-2026-…)", "Application number (DCOU-2026-…)")} aria-label={t("Numéro de dossier", "Application number")} className="h-9 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm" />
        <button type="submit" className="flex items-center gap-1 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"><Search className="h-3.5 w-3.5" />{t("Charger", "Load")}</button>
      </form>
      {data && (
        <>
          <section className="grid grid-cols-3 gap-3">
            {([["Total dû", t("Total dû", "Total due"), data.totalDu], ["Payé", label("Payé"), data.totalPaye], ["Solde", label("Solde"), data.solde]] as const).map(([cle, titre, montant]) => (
              <div key={cle} className="rounded-2xl border border-border bg-card p-4"><p className="text-[11px] uppercase text-muted-foreground">{titre}</p><p className={`mt-1 text-lg font-semibold ${cle === "Solde" && montant > 0 ? "text-destructive" : ""}`}>{fcfa(montant, intl)}</p></div>
            ))}
          </section>
          <section className="rounded-3xl border border-border bg-card p-4">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Charges · {data.etudiant} ({data.chambre ?? t("sans chambre", "no room")})</h3><button onClick={() => setCharge({ type: "Pénalité", libelle: "", montant: 0, echeance: "", reference: "" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{t("Ajouter", "Add")}</button></div>
            <table className="mt-3 w-full text-xs">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">{t("Libellé", "Description")}</th><th>Type</th><th className="text-right">{label("Montant")}</th><th>{label("Statut")}</th><th /></tr></thead>
              <tbody>{data.charges.map((x) => <tr key={x.id} className="border-b border-border/50 last:border-0"><td className="py-2">{x.libelle}</td><td>{label(x.type)}</td><td className="text-right">{fcfa(x.montant, intl)}</td><td>{label(x.statut)}</td><td className="text-right">{x.statut === "À payer" && <><button onClick={async () => { await api(`/pilotage/charges/${x.id}`, { method: "PATCH", body: { statut: "Payé" } }); await charger() }} className="text-brand">{t("Payé", "Mark paid")}</button> · <button onClick={async () => { await api(`/pilotage/charges/${x.id}`, { method: "PATCH", body: { statut: "Annulé" } }); await charger() }} className="text-destructive">{t("Annuler", "Cancel")}</button></>}</td></tr>)}</tbody>
            </table>
          </section>
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">{t("Paiements", "Payments")}</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{data.paiements.map((p) => <li key={p.ref} className="flex justify-between"><span>{p.date} · {label(p.moyen)}</span><span>{fcfa(p.montant, intl)} · {label(p.statut)}</span></li>)}</ul></div>
            <div className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">{t("Échéancier indicatif", "Indicative payment schedule")}</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{data.echeancier.map((e) => <li key={e.echeance} className="flex justify-between"><span>{e.echeance}</span><span className={e.statut === "Payé" ? "text-brand" : ""}>{fcfa(e.montant, intl)} · {label(e.statut)}</span></li>)}</ul></div>
          </section>
        </>
      )}
      <ModalDialog isOpen={!!charge} onClose={() => setCharge(null)} title={t("Ajouter une charge", "Add a charge")} maxWidth="md">
        {charge && <form onSubmit={enregistrerCharge} className="flex flex-col gap-3">
          <Field label="Type"><select value={charge.type} onChange={(e) => setCharge({ ...charge, type: e.target.value })} className={inputClass}>{["Pénalité", "Dommage", "Caution", "Remboursement", "Ajustement", "Autre"].map((type) => <option key={type} value={type}>{label(type)}</option>)}</select></Field>
          <Field label={t("Libellé", "Description")}><input required value={charge.libelle} onChange={(e) => setCharge({ ...charge, libelle: e.target.value })} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label={label("Montant")}><input required type="number" min={1} value={charge.montant || ""} onChange={(e) => setCharge({ ...charge, montant: Number(e.target.value) })} className={inputClass} /></Field><Field label={t("Échéance", "Due date")}><input type="date" value={charge.echeance} onChange={(e) => setCharge({ ...charge, echeance: e.target.value })} className={inputClass} /></Field></div>
          <Field label={t("Référence", "Reference")}><input value={charge.reference} onChange={(e) => setCharge({ ...charge, reference: e.target.value })} className={inputClass} /></Field>
          <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Clés ────────────────────────────────────────────────

function Cles() {
  const { t, label } = usePilotageLabels()
  const { data, erreur, recharger } = useCharge<CleItem[]>("/pilotage/cles")
  const [form, setForm] = useState<{ dossier: string; numeroCle: string; type: string; caution: number } | null>(null)
  const [message, setMessage] = useState("")

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      await api("/pilotage/cles", { body: form })
      setForm(null)
      setMessage(t("Clé remise et enregistrée.", "Key issued and recorded."))
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur || message} />
      <div className="flex justify-end"><button onClick={() => setForm({ dossier: "", numeroCle: "", type: "Chambre", caution: 0 })} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><KeyRound className="h-3.5 w-3.5" />{t("Remettre une clé", "Issue a key")}</button></div>
      <section className="rounded-3xl border border-border bg-card p-4">
        <table className="w-full text-xs">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">{label("Étudiant")}</th><th>{label("Chambre")}</th><th>{t("Clé", "Key")}</th><th>Type</th><th>{t("Remise", "Issue date")}</th><th>{t("Restitution", "Return date")}</th><th>{t("État", "Status")}</th><th /></tr></thead>
          <tbody>{(data ?? []).map((k) => <tr key={k.id} className="border-b border-border/50 last:border-0"><td className="py-2">{k.etudiant}<span className="block text-[10px] text-muted-foreground">{k.dossier}</span></td><td>{k.chambre ?? "—"}</td><td>{k.numeroCle}</td><td>{label(k.type)}</td><td>{k.remiseLe?.slice(0, 10) ?? "—"}</td><td>{k.restitutionLe?.slice(0, 10) ?? "—"}</td><td>{label(k.etat)}</td><td className="text-right">{!k.restitutionLe && <button onClick={async () => { await api(`/pilotage/cles/${k.id}`, { method: "PATCH", body: { action: "restituer" } }); recharger() }} className="text-brand">{t("Restituer", "Record return")}</button>}</td></tr>)}</tbody>
        </table>
        {(data ?? []).length === 0 && <p className="py-4 text-center text-xs text-muted-foreground">{t("Aucune clé enregistrée.", "No keys recorded.")}</p>}
      </section>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={t("Remettre une clé", "Issue a key")} maxWidth="md">
        {form && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label={label("Dossier")}><input required value={form.dossier} onChange={(e) => setForm({ ...form, dossier: e.target.value })} className={inputClass} /></Field>
          <Field label={t("Numéro de clé", "Key number")}><input required value={form.numeroCle} onChange={(e) => setForm({ ...form, numeroCle: e.target.value })} className={inputClass} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Type"><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>{["Chambre", "Portail", "Casier", "Autre"].map((type) => <option key={type} value={type}>{label(type)}</option>)}</select></Field><Field label={t("Caution (FCFA)", "Deposit (FCFA)")}><input type="number" min={0} value={form.caution} onChange={(e) => setForm({ ...form, caution: Number(e.target.value) })} className={inputClass} /></Field></div>
          <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Maintenance SLA ─────────────────────────────────────

function Maintenance() {
  const { t, label } = usePilotageLabels()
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
      setMessage(t("Ticket mis à jour.", "Ticket updated."))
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
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Ticket</th><th>{label("Bâtiment")}</th><th>{t("Priorité", "Priority")}</th><th>SLA</th><th>{label("Statut")}</th><th>Satisfaction</th><th /></tr></thead>
          <tbody>{(data ?? []).map((ticket) => <tr key={ticket.id} className="border-b border-border/50 last:border-0"><td className="py-2">{ticket.titre}<span className="block text-[10px] text-muted-foreground">{ticket.creeLe}</span></td><td>{t(ticket.cite, ticket.cite.replace(/^Bâtiment ([A-Z0-9]{1,2})$/, "Building $1"))}</td><td>{label(ticket.priorite)}</td><td className={ticket.enRetard ? "font-semibold text-destructive" : ""}>{ticket.slaCible ?? "—"}{ticket.enRetard ? t(" · en retard", " · overdue") : ""}</td><td>{label(ticket.statut)}</td><td>{ticket.satisfaction ? `${ticket.satisfaction}/5` : "—"}</td><td className="text-right"><button onClick={() => ouvrir(ticket)} className="rounded-full border border-border px-2.5 py-1">{t("Gérer", "Manage")}</button></td></tr>)}</tbody>
        </table>
      </section>
      <ModalDialog isOpen={!!cible} onClose={() => setCible(null)} title={`Ticket ${cible?.id ?? ""}`} subtitle={cible?.titre} maxWidth="md">
        {cible && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label={t("Échéance SLA", "SLA deadline")}><input type="datetime-local" value={form.slaCible} onChange={(e) => setForm({ ...form, slaCible: e.target.value })} className={inputClass} /></Field>
          <Field label={label("Statut")}><select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })} className={inputClass}>{["Signalé", "Assigné", "En cours", "Résolu", "Fermé"].map((statut) => <option key={statut} value={statut}>{label(statut)}</option>)}</select></Field>
          <Field label={t("Satisfaction (1 à 5)", "Satisfaction (1 to 5)")}><input type="number" min={0} max={5} value={form.satisfaction} onChange={(e) => setForm({ ...form, satisfaction: Number(e.target.value) })} className={inputClass} /></Field>
          <Field label={t("Commentaire", "Comment")}><textarea value={form.commentaire} onChange={(e) => setForm({ ...form, commentaire: e.target.value })} className={`${inputClass} resize-none`} /></Field>
          <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Communication ───────────────────────────────────────

function Communication() {
  const { t, label } = usePilotageLabels()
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
      setMessage(t("Modèle enregistré.", "Template saved."))
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }
  const supprimer = async (m: ModeleMessageItem) => {
    try {
      await api(`/pilotage/modeles/${m.id}`, { method: "DELETE" })
      setMessage(t("Modèle supprimé.", "Template deleted."))
      recharger()
    } catch (err) {
      setMessage(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur || message} />
      <div className="flex justify-end"><button onClick={() => setForm({ nom: "", canal: "SMS", sujet: "", message: "" })} className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"><MessageSquare className="h-3.5 w-3.5" />{t("Nouveau modèle", "New template")}</button></div>
      <div className="grid gap-3 md:grid-cols-2">
        {(data ?? []).map((m) => <article key={m.id} className="rounded-3xl border border-border bg-card p-4"><div className="flex items-start justify-between"><div><h3 className="text-sm font-semibold">{m.nom}</h3><p className="text-[11px] text-muted-foreground">{m.canal === "In-app" ? t("Dans l’application", m.canal) : m.canal}</p></div><div className="flex gap-2 text-xs"><button onClick={() => setForm(m)} className="text-brand">{t("Modifier", "Edit")}</button><button onClick={() => supprimer(m)} className="text-destructive">{t("Supprimer", "Delete")}</button></div></div><p className="mt-2 text-xs font-medium">{m.sujet}</p><p className="mt-1 text-xs text-muted-foreground">{m.message}</p></article>)}
      </div>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={form?.id ? t("Modifier le modèle", "Edit template") : t("Nouveau modèle", "New template")} maxWidth="md">
        {form && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label={label("Nom")}><input required value={form.nom ?? ""} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field>
          <Field label={t("Canal", "Channel")}><select value={form.canal ?? "SMS"} onChange={(e) => setForm({ ...form, canal: e.target.value })} className={inputClass}>{["SMS", "Email", "SMS + Email", "In-app"].map((x) => <option key={x} value={x}>{x === "In-app" ? t("Dans l’application", x) : x}</option>)}</select></Field>
          <Field label={t("Sujet", "Subject")}><input required value={form.sujet ?? ""} onChange={(e) => setForm({ ...form, sujet: e.target.value })} className={inputClass} /></Field>
          <Field label="Message"><textarea required value={form.message ?? ""} onChange={(e) => setForm({ ...form, message: e.target.value })} className={`${inputClass} min-h-24 resize-none`} /></Field>
          <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Sécurité & conservation ──────────────────────────────

const sections: Record<string, readonly [string, string]> = {
  apercu: ["Aperçu", "Overview"],
  dossiers: ["Dossiers", "Applications"],
  commission: ["Commission", "Housing committee"],
  renouvellements: ["Renouvellements", "Renewals"],
  chambres: ["Cités et chambres", "Residences and rooms"],
  paiements: ["Paiements", "Payments"],
  infrastructures: ["Infrastructures", "Facilities"],
  notifications: ["Notifications", "Notifications"],
  activites: ["Activités", "Activities"],
  archives: ["Archives", "Archives"],
  parametres: ["Paramètres", "Settings"],
  etatsLieux: ["États des lieux", "Room inspections"],
  vieCite: ["Vie en cité", "Residence life"],
  equipe: ["Équipe", "Team"],
  historique: ["Historique", "History"],
  actualites: ["Actualités", "News"],
  pilotage: ["Pilotage administratif", "Administrative management"],
}

function Securite() {
  const { t, s, locale } = useI18n()
  const { data, erreur, recharger } = useCharge<SecuriteData>("/pilotage/securite")
  const [annees, setAnnees] = useState(7)
  const [anonymisation, setAnonymisation] = useState<string | null>(null)
  const [message, setMessage] = useState("")
  useEffect(() => { if (data) setAnnees(data.conservation.annees) }, [data])

  const enregistrerConservation = async () => {
    try {
      await api("/pilotage/conservation", { body: { annees } })
      setMessage(t("Durée de conservation enregistrée.", "Retention period saved."))
      recharger()
    } catch (e) {
      setMessage(errorMessage(e))
    }
  }
  const anonymiser = async () => {
    try {
      const out = await api<{ anonymises: number }>("/pilotage/anonymiser", { body: { confirmation: anonymisation } })
      setMessage(t(`${out.anonymises} dossier(s) anonymisé(s).`, `${out.anonymises} ${out.anonymises === 1 ? "application" : "applications"} anonymised.`))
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
            <h3 className="text-sm font-semibold">{t("Matrice des permissions", "Permissions matrix")}</h3>
            <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Section</th><th>{t("Rôles autorisés", "Allowed roles")}</th></tr></thead><tbody>{data.permissions.map((p) => <tr key={p.section} className="border-b border-border/50 last:border-0"><td className="py-1.5 font-medium">{Object.hasOwn(sections, p.section) ? t(...sections[p.section]) : p.section}</td><td>{p.roles.map((role) => locale === "fr" && Object.hasOwn(roleLabels, role) ? roleLabels[role as Role] : s(role)).join(", ")}</td></tr>)}</tbody></table></div>
          </section>
          <section className="rounded-3xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">{t("Conservation des données", "Data retention")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{data.conservation.eligibles} {t("dossier(s) éligible(s) à l’anonymisation (sans chambre).", `${data.conservation.eligibles === 1 ? "application is" : "applications are"} eligible for anonymisation (no room assigned).`)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label htmlFor="retention-years" className="text-xs text-muted-foreground">{t("Conserver", "Retain for")}</label>
              <input id="retention-years" type="number" min={1} max={50} value={annees} onChange={(e) => setAnnees(Number(e.target.value))} className="h-8 w-20 rounded-lg border border-border bg-background px-2 text-xs" />
              <span className="text-xs text-muted-foreground">{t("ans", annees === 1 ? "year" : "years")}</span>
              <button onClick={enregistrerConservation} className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent">{t("Enregistrer", "Save")}</button>
              <button onClick={() => setAnonymisation("")} className="rounded-full bg-destructive px-3 py-1.5 text-xs font-medium text-white">{t("Anonymiser…", "Anonymise…")}</button>
            </div>
          </section>
          <section className="rounded-3xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">{t("Journal d’accès aux données", "Data access log")}</h3>
            <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto text-xs">{(data.acces ?? []).map((a) => <li key={a.id} className="flex justify-between gap-3 border-b border-border/40 py-1"><span>{a.createdAt} · {a.acteur}</span><span className="text-muted-foreground">{a.action} · {a.ressource}{a.reference ? ` · ${a.reference}` : ""}</span></li>)}</ul>
          </section>
        </>
      )}
      <ModalDialog isOpen={anonymisation !== null} onClose={() => setAnonymisation(null)} title={t("Anonymiser les anciens dossiers", "Anonymise old applications")} maxWidth="sm">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{t("Cette action est irréversible. Saisissez", "This action cannot be undone. Enter")} <strong className="text-foreground">ANONYMISER</strong> {t("pour confirmer.", "to confirm.")}</p>
          <input aria-label={t("Mot de confirmation", "Confirmation word")} value={anonymisation ?? ""} onChange={(e) => setAnonymisation(e.target.value)} className={inputClass} />
          <button onClick={anonymiser} disabled={anonymisation !== "ANONYMISER"} className="rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{t("Anonymiser", "Anonymise")}</button>
        </div>
      </ModalDialog>
    </div>
  )
}

// ── Audit filtrable ─────────────────────────────────────

function Audit() {
  const { t } = useI18n()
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

  const exporterCsv = () => {
    if (!data) return
    const entetes = ["Date", t("Heure", "Time"), t("Acteur", "Actor"), "Action", t("Détail", "Details")]
    const lignes = data.items.map((a) => [a.date, a.heure, a.acteur, a.action, a.detail])
    downloadText("audit.csv", "\ufeff" + encodeCsv([entetes, ...lignes], { lineEnding: "\n" }))
  }

  return (
    <div className="flex flex-col gap-4">
      <Erreur message={erreur} />
      <form onSubmit={(e) => { e.preventDefault(); void charger() }} className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <select aria-label={t("Acteur", "Actor")} value={filtres.acteur} onChange={(e) => setFiltres({ ...filtres, acteur: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-xs"><option value="">{t("Tous les acteurs", "All actors")}</option>{(data?.acteurs ?? []).map((a) => <option key={a}>{a}</option>)}</select>
        <input value={filtres.action} onChange={(e) => setFiltres({ ...filtres, action: e.target.value })} placeholder="Action" aria-label="Action" className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input value={filtres.module} onChange={(e) => setFiltres({ ...filtres, module: e.target.value })} placeholder={t("Module / mot-clé", "Module / keyword")} aria-label={t("Module / mot-clé", "Module / keyword")} className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input value={filtres.dossier} onChange={(e) => setFiltres({ ...filtres, dossier: e.target.value })} placeholder={t("Dossier", "Application")} aria-label={t("Dossier", "Application")} className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input type="date" aria-label={t("Date de début", "Start date")} value={filtres.debut} onChange={(e) => setFiltres({ ...filtres, debut: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <input type="date" aria-label={t("Date de fin", "End date")} value={filtres.fin} onChange={(e) => setFiltres({ ...filtres, fin: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-xs" />
        <button type="submit" className="h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground sm:col-span-3 lg:col-span-6">{t("Filtrer", "Filter")}</button>
      </form>
      <div className="flex justify-end"><button onClick={exporterCsv} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-accent"><Download className="h-3.5 w-3.5" />{t("Exporter CSV", "Export CSV")}</button></div>
      <div className="overflow-x-auto rounded-3xl border border-border bg-card"><table className="w-full min-w-[640px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">Date</th><th>{t("Acteur", "Actor")}</th><th>Action</th><th>{t("Détail", "Details")}</th></tr></thead><tbody>{(data?.items ?? []).map((a) => <tr key={a.id} className="border-b border-border/50 last:border-0"><td className="px-3 py-1.5">{a.date} {a.heure}</td><td>{a.acteur}</td><td>{a.action}</td><td className="text-muted-foreground">{a.detail}</td></tr>)}</tbody></table></div>
    </div>
  )
}

// ── Page ────────────────────────────────────────────────

const onglets = [
  { cle: "decisionnel", label: ["Décisionnel", "Analytics"], icon: BarChart3, roles: ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"] },
  { cle: "rapports", label: ["Rapports", "Reports"], icon: FileText, roles: ["ADMIN", "GESTIONNAIRE", "COMPTABLE", "COMMISSION"] },
  { cle: "grand-livre", label: ["Grand livre", "Ledger"], icon: BookOpen, roles: ["ADMIN", "GESTIONNAIRE", "COMPTABLE"] },
  { cle: "cles", label: ["Clés", "Keys"], icon: KeyRound, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "maintenance", label: ["Maintenance SLA", "Maintenance SLA"], icon: Wrench, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "communication", label: ["Communication", "Communications"], icon: Megaphone, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "securite", label: ["Sécurité", "Security"], icon: ShieldCheck, roles: ["ADMIN", "GESTIONNAIRE"] },
  { cle: "audit", label: ["Audit", "Audit"], icon: ClipboardList, roles: ["ADMIN", "GESTIONNAIRE"] },
] as const

type Onglet = (typeof onglets)[number]["cle"]

export default function PilotagePage() {
  const { t } = useI18n()
  const { user } = useSession()
  const [onglet, setOnglet] = useState<Onglet>("decisionnel")
  const visibles = onglets.filter((o) => !!user && (o.roles as readonly string[]).includes(user.role))

  return (
    <DcouShell title={t("Pilotage administratif", "Administrative management")} subtitle={t("P1 · décisionnel, rapports, grand livre, clés, maintenance, communication, sécurité et audit", "P1 · analytics, reports, ledger, keys, maintenance, communications, security and audit")}>
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-secondary p-1">
        {visibles.map((o) => (
          <button key={o.cle} onClick={() => setOnglet(o.cle)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${onglet === o.cle ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
            <o.icon className="h-3.5 w-3.5" />{t(o.label[0], o.label[1])}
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
