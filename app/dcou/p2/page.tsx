"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { api, errorMessage, uploadFile } from "@/lib/client/api"
import { useSession } from "@/lib/client/stores"
import { useI18n } from "@/lib/i18n/client"
import type {
  ActifItem, AttenteItem, BesoinSpecifiqueItem, ColisItem, ColocationItem, DocumentCoffreItem,
  IncidentItem, RendezVousItem, VisiteurItem,
} from "@/lib/types"
import {
  Boxes, FileText, Home, KeyRound, ShieldCheck, Smartphone, UserRound, Wrench,
} from "lucide-react"

const libelles: Record<string, string> = {
  Programmé: "Scheduled", Honoré: "Attended", Approuvée: "Approved", Refusée: "Declined",
  Médiation: "Mediation", Clos: "Closed", Critique: "Critical",
  Conflit: "Conflict", Sécurité: "Safety", Dégât: "Damage",
  Endommagé: "Damaged", "Hors service": "Out of service", Mobilier: "Furniture",
  Handicap: "Disability", "Animal d'assistance": "Assistance animal", Santé: "Health", Urgence: "Emergency",
  Visiteur: "Visitor", Colis: "Parcel", "Rendez-vous": "Appointment",
}

function useP2I18n() {
  const { t, s, intl } = useI18n()
  const libelle = (valeur: string) => Object.hasOwn(libelles, valeur) ? t(valeur, libelles[valeur]) : s(valeur)
  const date = (valeur?: string) => {
    if (!valeur) return "—"
    const jour = /^\d{4}-\d{2}-\d{2}$/.test(valeur)
    const horodatage = new Date(jour || valeur.includes("T") ? valeur : `${valeur.replace(" ", "T")}Z`)
    if (Number.isNaN(horodatage.getTime())) return valeur
    return jour ? horodatage.toLocaleDateString(intl, { timeZone: "UTC" }) : horodatage.toLocaleString(intl)
  }
  return { t, libelle, date, intl }
}

function useCharge<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [erreur, setErreur] = useState("")
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let actif = true
    api<T>(url).then((d) => { if (actif) { setData(d); setErreur("") } }).catch((e) => { if (actif) setErreur(errorMessage(e)) })
    return () => { actif = false }
  }, [url, tick])
  return { data, erreur, recharger: () => setTick((t) => t + 1) }
}

function Notice({ erreur, message }: { erreur: string; message?: string | [string, string] }) {
  const { t } = useI18n()
  if (!erreur && !message) return null
  const texte = erreur || (typeof message === "string" ? message : message ? t(...message) : "")
  return <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{(erreur || typeof message === "string") && `${t("L’action a échoué.", "The action failed.")} `}{texte}</p>
}

// ── Documents ────────────────────────────────────────────

function Documents() {
  const { t, libelle, date } = useP2I18n()
  const { user } = useSession()
  const officiel = user?.role === "ADMIN" || user?.role === "GESTIONNAIRE"
  const { data, erreur, recharger } = useCharge<DocumentCoffreItem[]>("/p2/documents")
  const [form, setForm] = useState<{ dossier: string; nom: string; type: string; fichier: File | null } | null>(null)
  const [message, setMessage] = useState<string | [string, string]>("")
  const [envoi, setEnvoi] = useState(false)
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form?.fichier || envoi) return
    setEnvoi(true)
    try {
      const { id } = await uploadFile(form.fichier)
      await api("/p2/documents", { body: { dossier: form.dossier, nom: form.nom, type: form.type, fileId: id } })
      setForm(null); setMessage(["Document déposé.", "Document uploaded."]); recharger()
    } catch (err) { setMessage(errorMessage(err)) } finally { setEnvoi(false) }
  }
  return (
    <div className="flex flex-col gap-4">
      <Notice erreur={erreur} message={message} />
      <div className="flex justify-end"><button onClick={() => setForm({ dossier: "", nom: "", type: officiel ? "Attestation" : "Autre", fichier: null })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{t("Déposer un document", "Upload a document")}</button></div>
      <div className="grid gap-3 md:grid-cols-2">
        {(data ?? []).map((d) => (
          <article key={d.id} className="rounded-3xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">{d.nom} <span className="text-muted-foreground">v{d.version}</span></h3>
                <p className="text-[11px] text-muted-foreground">{d.etudiant} · {d.dossier} · {libelle(d.type)}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${d.statut === "Signé" ? "bg-brand/15 text-brand" : "bg-amber-500/15 text-amber-700"}`}>{libelle(d.statut)}</span>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{t(`Signé par ${d.signePar ?? "—"} le ${date(d.signeLe)}`, `Signed by ${d.signePar ?? "—"} on ${date(d.signeLe)}`)}</p>
            {d.fileId && <a className="mt-2 inline-block text-xs underline" href={`/api/files/${encodeURIComponent(d.fileId)}?download`}>{t("Télécharger le document", "Download document")}</a>}
          </article>
        ))}
      </div>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={t("Déposer au coffre-fort", "Upload to the document vault")} maxWidth="md">
        {form && <form onSubmit={enregistrer} className="flex flex-col gap-3">
          <Field label={t("Dossier", "Application")}><input required value={form.dossier} onChange={(e) => setForm({ ...form, dossier: e.target.value })} className={inputClass} /></Field>
          <Field label={t("Nom du document", "Document name")}><input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field>
          <Field label={t("Type", "Type")}><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>{(officiel ? ["Attestation", "Contrat", "Quittance", "Convocation", "Autorisation", "Autre"] : ["Autre"]).map((x) => <option key={x} value={x}>{libelle(x)}</option>)}</select></Field>
          <Field label={t("Fichier", "File")}><input required type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" onChange={(e) => setForm({ ...form, fichier: e.target.files?.[0] ?? null })} className={inputClass} /></Field>
          <PrimaryButton type="submit" disabled={envoi}>{envoi ? t("Dépôt en cours…", "Uploading…") : t("Déposer", "Upload")}</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Front desk ──────────────────────────────────────────

function FrontDesk() {
  const { t, libelle, date } = useP2I18n()
  const { data, erreur, recharger } = useCharge<{ visiteurs: VisiteurItem[]; colis: ColisItem[]; rendezVous: RendezVousItem[] }>("/p2/front-desk")
  const [form, setForm] = useState<{ type: string; nom: string; dossier: string; motif: string; date: string; heure: string } | null>(null)
  const [message, setMessage] = useState<string | [string, string]>("")
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      if (form.type === "Visiteur") await api("/p2/visiteurs", { body: { nom: form.nom, dossier: form.dossier || undefined, motif: form.motif } })
      if (form.type === "Colis") await api("/p2/colis", { body: { dossier: form.dossier || undefined, description: form.motif } })
      if (form.type === "Rendez-vous") await api("/p2/rendez-vous", { body: { dossier: form.dossier || undefined, motif: form.motif, date: form.date, heure: form.heure } })
      setForm(null); setMessage(["Enregistré.", "Entry saved."]); recharger()
    } catch (err) { setMessage(errorMessage(err)) }
  }
  return (
    <div className="flex flex-col gap-4">
      <Notice erreur={erreur} message={message} />
      <div className="flex justify-end"><button onClick={() => setForm({ type: "Visiteur", nom: "", dossier: "", motif: "", date: new Date().toISOString().slice(0, 10), heure: "08:00" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{t("Nouvelle entrée", "New entry")}</button></div>
      <div className="grid gap-3 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">{t("Visiteurs", "Visitors")}</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{(data?.visiteurs ?? []).map((v) => <li key={v.id} className="flex justify-between gap-2"><span>{v.nom} · {v.motif}</span><button onClick={async () => { await api(`/p2/visiteurs/${v.id}`, { method: "PATCH" }); recharger() }} className="text-brand">{v.sortieLe ? t("Sorti", "Checked out") : t("Sortie", "Check out")}</button></li>)}</ul></section>
        <section className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">{t("Colis", "Parcels")}</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{(data?.colis ?? []).map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{x.description}</span><button onClick={async () => { await api(`/p2/colis/${x.id}`, { method: "PATCH", body: { retirePar: "Résident" } }); recharger() }} className="text-brand">{x.retireLe ? t("Retiré", "Collected") : t("Retirer", "Mark as collected")}</button></li>)}</ul></section>
        <section className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">{t("Rendez-vous", "Appointments")}</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{(data?.rendezVous ?? []).map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{date(x.date)} {x.heure} · {x.motif}</span><button aria-label={t(`${libelle(x.statut)} — marquer le rendez-vous comme honoré`, `${libelle(x.statut)} — mark appointment as attended`)} onClick={async () => { await api(`/p2/rendez-vous/${x.id}`, { method: "PATCH", body: { statut: "Honoré" } }); recharger() }} className="text-brand">{libelle(x.statut)}</button></li>)}</ul></section>
      </div>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={t("Accueil", "Front desk")} maxWidth="md">
        {form && <form onSubmit={envoyer} className="flex flex-col gap-3">
          <Field label={t("Type", "Type")}><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>{["Visiteur", "Colis", "Rendez-vous"].map((x) => <option key={x} value={x}>{libelle(x)}</option>)}</select></Field>
          {form.type === "Visiteur" && <Field label={t("Nom du visiteur", "Visitor name")}><input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field>}
          <Field label={t("Dossier (facultatif)", "Application (optional)")}><input value={form.dossier} onChange={(e) => setForm({ ...form, dossier: e.target.value })} className={inputClass} /></Field>
          <Field label={form.type === "Colis" ? t("Description du colis", "Parcel description") : t("Motif", "Reason")}><input required value={form.motif} onChange={(e) => setForm({ ...form, motif: e.target.value })} className={inputClass} /></Field>
          {form.type === "Rendez-vous" && <div className="grid grid-cols-2 gap-3">
            <Field label={t("Date", "Date")}><input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} /></Field>
            <Field label={t("Heure", "Time")}><input type="time" required value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} className={inputClass} /></Field>
          </div>}
          <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
        </form>}
      </ModalDialog>
    </div>
  )
}

// ── Attente, loterie, choix ─────────────────────────────

function Attente() {
  const { t, libelle, intl } = useP2I18n()
  const { data, erreur, recharger } = useCharge<{ items: AttenteItem[]; chambres: { numero: string; batiment: string; libres: number }[] }>("/p2/attente")
  const [choix, setChoix] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | [string, string]>("")
  const attribuer = async (numero: string) => {
    const chambre = choix[numero]
    if (!chambre) return
    try { await api(`/p2/attribuer/${numero}`, { body: { chambre } }); setMessage([`Chambre ${chambre} attribuée à ${numero}.`, `Room ${chambre} assigned to application ${numero}.`]); recharger() } catch (e) { setMessage(errorMessage(e)) }
  }
  const total = data?.items.length ?? 0
  const nombre = total.toLocaleString(intl)
  return (
    <div className="flex flex-col gap-4">
      <Notice erreur={erreur} message={message} />
      <div className="flex items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{t(`${nombre} dossier(s) en attente de chambre.`, `${nombre} application${total === 1 ? "" : "s"} waiting for a room.`)}</p><button onClick={async () => { await api("/p2/loterie", { method: "POST" }); recharger() }} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{t("Tirer la loterie", "Run room lottery")}</button></div>
      <div className="overflow-x-auto rounded-3xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-xs">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">{t("Rang", "Rank")}</th><th>{t("Dossier", "Application")}</th><th>{t("Étudiant", "Student")}</th><th>{t("Score", "Score")}</th><th>{t("Type", "Type")}</th><th>{t("Chambre", "Room")}</th></tr></thead>
          <tbody>{(data?.items ?? []).map((x) => (
            <tr key={x.numero} className="border-b border-border/50 last:border-0">
              <td className="px-3 py-1.5">{x.rangLoterie?.toLocaleString(intl) ?? "—"}</td><td>{x.numero}</td><td>{x.etudiant}</td><td>{x.score.toLocaleString(intl)}</td><td>{libelle(x.typeChambre)}</td>
              <td className="flex gap-1 py-1">
                <select aria-label={t(`Chambre pour le dossier ${x.numero}`, `Room for application ${x.numero}`)} value={choix[x.numero] ?? ""} onChange={(e) => setChoix({ ...choix, [x.numero]: e.target.value })} className="h-7 rounded-lg border border-border bg-background px-1 text-[11px]">
                  <option value="">{t("Choisir…", "Select…")}</option>
                  {(data?.chambres ?? []).filter((ch) => ch.libres > 0).map((ch) => <option key={ch.numero} value={ch.numero}>{ch.numero} ({ch.libres.toLocaleString(intl)})</option>)}
                </select>
                <button onClick={() => attribuer(x.numero)} className="rounded-full bg-primary px-2 text-[10px] font-semibold text-primary-foreground">{t("Attribuer", "Assign")}</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

// ── Colocation ──────────────────────────────────────────

function Colocations() {
  const { t, libelle, date } = useP2I18n()
  const { data, erreur, recharger } = useCharge<ColocationItem[]>("/p2/colocations")
  return <div className="flex flex-col gap-4"><Notice erreur={erreur} /><div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((x) => (
    <article key={x.id} className="rounded-3xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold">{x.etudiant} → {x.camaradeMatricule}</h3><p className="text-[11px] text-muted-foreground">{x.dossier} · {date(x.createdAt)}</p><p className="mt-1 text-xs">{x.message}</p>
      <div className="mt-2 flex gap-2"><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{libelle(x.statut)}</span>
        {x.statut === "En attente" && <>
          <button onClick={async () => { await api(`/p2/colocations/${x.id}`, { method: "PATCH", body: { statut: "Approuvée" } }); recharger() }} className="text-[11px] text-brand">{t("Approuver", "Approve")}</button>
          <button onClick={async () => { await api(`/p2/colocations/${x.id}`, { method: "PATCH", body: { statut: "Refusée" } }); recharger() }} className="text-[11px] text-destructive">{t("Refuser", "Decline")}</button>
        </>}
      </div>
    </article>
  ))}</div></div>
}

// ── Incidents ──────────────────────────────────────────

function Incidents() {
  const { t, libelle, date } = useP2I18n()
  const { data, erreur, recharger } = useCharge<IncidentItem[]>("/p2/incidents")
  const [cible, setCible] = useState<IncidentItem | null>(null)
  const [form, setForm] = useState({ statut: "Ouvert", suivi: "" })
  return <div className="flex flex-col gap-4"><Notice erreur={erreur} />
    <div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((i) => (
      <article key={i.id} className="rounded-3xl border border-border bg-card p-4">
        <div className="flex justify-between gap-2"><h3 className="text-sm font-semibold">{libelle(i.type)} · {libelle(i.gravite)}</h3><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{libelle(i.statut)}</span></div>
        <p className="text-[11px] text-muted-foreground">{i.etudiant ?? t("sans étudiant", "no student linked")} · {date(i.createdAt)}</p><p className="mt-1 text-xs">{i.description}</p>
        {i.suivi && <p className="mt-1 rounded-xl bg-secondary/50 p-2 text-[11px]">{i.suivi}</p>}
        <button onClick={() => { setCible(i); setForm({ statut: i.statut, suivi: i.suivi ?? "" }) }} className="mt-2 rounded-full border border-border px-3 py-1 text-[11px]">{t("Suivre", "Follow up")}</button>
      </article>
    ))}</div>
    <ModalDialog isOpen={!!cible} onClose={() => setCible(null)} title={t("Suivi de l'incident", "Incident follow-up")} maxWidth="md">
      {cible && <form onSubmit={async (e) => { e.preventDefault(); await api(`/p2/incidents/${cible.id}`, { method: "PATCH", body: form }); setCible(null); recharger() }} className="flex flex-col gap-3">
        <Field label={t("Statut", "Status")}><select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })} className={inputClass}>{["Ouvert", "Médiation", "Clos"].map((x) => <option key={x} value={x}>{libelle(x)}</option>)}</select></Field>
        <Field label={t("Suivi", "Follow-up notes")}><textarea value={form.suivi} onChange={(e) => setForm({ ...form, suivi: e.target.value })} className={`${inputClass} min-h-24 resize-none`} /></Field>
        <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
      </form>}
    </ModalDialog>
  </div>
}

// ── Actifs ─────────────────────────────────────────────

function Actifs() {
  const { t, libelle, date, intl } = useP2I18n()
  const { data, erreur, recharger } = useCharge<ActifItem[]>("/p2/actifs")
  const [form, setForm] = useState<{ nom: string; categorie: string; batiment: string; chambre: string; valeur: number } | null>(null)
  return <div className="flex flex-col gap-4"><Notice erreur={erreur} />
    <div className="flex justify-end"><button onClick={() => setForm({ nom: "", categorie: "Mobilier", batiment: "", chambre: "", valeur: 0 })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{t("Ajouter un actif", "Add an asset")}</button></div>
    <div className="overflow-x-auto rounded-3xl border border-border bg-card">
      <table className="w-full min-w-[640px] text-xs">
        <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">{t("Nom", "Name")}</th><th>{t("Catégorie", "Category")}</th><th>{t("Bât./Chambre", "Building / Room")}</th><th>{t("État", "Condition")}</th><th>{t("Valeur", "Value")}</th><th>{t("Garantie", "Warranty")}</th></tr></thead>
        <tbody>{(data ?? []).map((a) => <tr key={a.id} className="border-b border-border/50 last:border-0"><td className="px-3 py-1.5">{a.nom}</td><td>{libelle(a.categorie)}</td><td>{a.batiment ?? "—"} / {a.chambre ?? "—"}</td><td>{libelle(a.etat)}</td><td>{a.valeur.toLocaleString(intl)} {t("F", "FCFA")}</td><td>{date(a.garantieFin)}</td></tr>)}</tbody>
      </table>
    </div>
    <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title={t("Nouvel actif", "New asset")} maxWidth="md">
      {form && <form onSubmit={async (e) => { e.preventDefault(); await api("/p2/actifs", { body: form }); setForm(null); recharger() }} className="flex flex-col gap-3">
        <Field label={t("Nom", "Name")}><input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field>
        <Field label={t("Catégorie", "Category")}><input required value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })} className={inputClass} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("Bâtiment", "Building")}><input value={form.batiment} onChange={(e) => setForm({ ...form, batiment: e.target.value })} className={inputClass} /></Field>
          <Field label={t("Chambre", "Room")}><input value={form.chambre} onChange={(e) => setForm({ ...form, chambre: e.target.value })} className={inputClass} /></Field>
        </div>
        <Field label={t("Valeur (FCFA)", "Value (FCFA)")}><input type="number" value={form.valeur} onChange={(e) => setForm({ ...form, valeur: Number(e.target.value) })} className={inputClass} /></Field>
        <PrimaryButton type="submit">{t("Enregistrer", "Save")}</PrimaryButton>
      </form>}
    </ModalDialog>
  </div>
}

// ── Besoins spécifiques ────────────────────────────────

function Besoins() {
  const { t, libelle } = useP2I18n()
  const { data, erreur, recharger } = useCharge<BesoinSpecifiqueItem[]>("/p2/besoins")
  return <div className="flex flex-col gap-4"><Notice erreur={erreur} /><div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((b) => (
    <article key={b.id} className="rounded-3xl border border-border bg-card p-4">
      <div className="flex justify-between gap-2"><h3 className="text-sm font-semibold">{libelle(b.type)}</h3>
        <select aria-label={t(`Statut de la demande de ${b.etudiant}`, `Request status for ${b.etudiant}`)} value={b.statut} onChange={async (e) => { await api(`/p2/besoins/${b.id}`, { method: "PATCH", body: { statut: e.target.value } }); recharger() }} className="h-7 rounded-lg border border-border bg-background px-1 text-[11px]">{["En attente", "Pris en compte", "Clos"].map((s) => <option key={s} value={s}>{libelle(s)}</option>)}</select>
      </div>
      <p className="text-[11px] text-muted-foreground">{b.etudiant} · {b.dossier ?? t("sans dossier", "no application")}</p><p className="mt-1 text-xs">{b.description}</p>
      {b.contactUrgence && <p className="mt-1 text-[11px] text-destructive">{t("Urgence :", "Emergency contact:")} {b.contactUrgence}</p>}
    </article>
  ))}</div></div>
}

// ── PWA ────────────────────────────────────────────────

function Pwa() {
  const { t } = useI18n()
  const [etat, setEtat] = useState<"verification" | "incompatible" | "disponible" | "inactif">("verification")
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return setEtat("incompatible")
    navigator.serviceWorker.ready.then(() => setEtat("disponible")).catch(() => setEtat("inactif"))
  }, [])
  const message = {
    verification: t("Vérification…", "Checking…"),
    incompatible: t("Service worker non supporté.", "This browser does not support service workers."),
    disponible: t("Application disponible hors ligne (coquille et ressources statiques).", "The app shell and static assets are available offline."),
    inactif: t("Service worker non actif.", "The service worker is inactive."),
  }[etat]
  return <section className="rounded-3xl border border-border bg-card p-5">
    <h2 className="flex items-center gap-2 text-sm font-semibold"><Smartphone className="h-4 w-4 text-brand" />{t("Application mobile / hors ligne", "Mobile app / offline access")}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{message}</p>
    <p className="mt-2 text-xs text-muted-foreground">{t("Installez la plateforme depuis le menu du navigateur (« Ajouter à l'écran d'accueil »). Les pages déjà visitées restent consultables en cas de coupure réseau ; les saisies sont renvoyées dès le retour de la connexion.", "Install the platform from your browser menu (“Add to Home Screen”). Pages you have already visited remain available offline, and submissions are sent when you reconnect.")}</p>
  </section>
}

const onglets = [
  ["documents", "Documents", "Documents", FileText, Documents],
  ["front-desk", "Accueil", "Front desk", KeyRound, FrontDesk],
  ["attente", "Attente & choix", "Waiting list & room selection", Home, Attente],
  ["colocation", "Colocation", "Roommate requests", UserRound, Colocations],
  ["incidents", "Incidents", "Incidents", ShieldCheck, Incidents],
  ["actifs", "Actifs", "Assets", Boxes, Actifs],
  ["besoins", "Accessibilité", "Accessibility", Wrench, Besoins],
  ["pwa", "PWA", "PWA", Smartphone, Pwa],
] as const

export default function P2Page() {
  const { t } = useI18n()
  const [onglet, setOnglet] = useState<(typeof onglets)[number][0]>("documents")
  const Actif = onglets.find((o) => o[0] === onglet)![4]
  return (
    <DcouShell title={t("Services P2", "P2 Services")} subtitle={t("Documents, accueil, attente, colocation, incidents, actifs, accessibilité et PWA", "Documents, front desk, waiting list, roommate requests, incidents, assets, accessibility and offline access")}>
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-secondary p-1">
        {onglets.map(([cle, fr, en, Icon]) => <button key={cle} onClick={() => setOnglet(cle)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${onglet === cle ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}><Icon className="h-3.5 w-3.5" />{t(fr, en)}</button>)}
      </div>
      <Actif />
    </DcouShell>
  )
}
