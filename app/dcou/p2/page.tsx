"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { api, errorMessage } from "@/lib/client/api"
import type {
  ActifItem, AttenteItem, BesoinSpecifiqueItem, ColisItem, ColocationItem, DocumentCoffreItem,
  IncidentItem, RendezVousItem, VisiteurItem,
} from "@/lib/types"
import {
  BookOpen, Boxes, CalendarClock, FileText, Home, KeyRound, Megaphone, ShieldCheck, Smartphone, UserRound, Wrench,
} from "lucide-react"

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

const Err = ({ e }: { e: string }) => e ? <p className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{e}</p> : null

// ── Documents ────────────────────────────────────────────

function Documents() {
  const { data, erreur, recharger } = useCharge<DocumentCoffreItem[]>("/p2/documents")
  const [form, setForm] = useState<{ dossier: string; nom: string; type: string; fileId: string } | null>(null)
  const [message, setMessage] = useState("")
  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      await api("/p2/documents", { body: { ...form, fileId: form.fileId || undefined } })
      setForm(null); setMessage("Document déposé."); recharger()
    } catch (err) { setMessage(errorMessage(err)) }
  }
  const signer = async (d: DocumentCoffreItem) => {
    try { await api(`/p2/documents/${d.id}/signer`, { method: "POST" }); setMessage("Document signé."); recharger() } catch (e) { setMessage(errorMessage(e)) }
  }
  return (
    <div className="flex flex-col gap-4">
      <Err e={erreur || message} />
      <div className="flex justify-end"><button onClick={() => setForm({ dossier: "", nom: "", type: "Attestation", fileId: "" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Déposer un document</button></div>
      <div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((d) => <article key={d.id} className="rounded-3xl border border-border bg-card p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold">{d.nom} <span className="text-muted-foreground">v{d.version}</span></h3><p className="text-[11px] text-muted-foreground">{d.etudiant} · {d.dossier} · {d.type}</p></div><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${d.statut === "Signé" ? "bg-brand/15 text-brand" : "bg-amber-500/15 text-amber-700"}`}>{d.statut}</span></div><p className="mt-2 text-[11px] text-muted-foreground">Signé par {d.signePar ?? "—"} le {d.signeLe ?? "—"}</p>{d.statut !== "Signé" && <button onClick={() => signer(d)} className="mt-2 rounded-full border border-border px-3 py-1 text-[11px] font-medium">Signer électroniquement</button>}</article>)}</div>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title="Déposer au coffre-fort" maxWidth="md">
        {form && <form onSubmit={enregistrer} className="flex flex-col gap-3"><Field label="Dossier"><input required value={form.dossier} onChange={(e) => setForm({ ...form, dossier: e.target.value })} className={inputClass} /></Field><Field label="Nom du document"><input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field><Field label="Type"><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>{["Attestation", "Contrat", "Quittance", "Convocation", "Autorisation", "Autre"].map((x) => <option key={x}>{x}</option>)}</select></Field><Field label="Identifiant fichier (facultatif)"><input value={form.fileId} onChange={(e) => setForm({ ...form, fileId: e.target.value })} className={inputClass} /></Field><PrimaryButton type="submit">Déposer</PrimaryButton></form>}
      </ModalDialog>
    </div>
  )
}

// ── Front desk ──────────────────────────────────────────

function FrontDesk() {
  const { data, erreur, recharger } = useCharge<{ visiteurs: VisiteurItem[]; colis: ColisItem[]; rendezVous: RendezVousItem[] }>("/p2/front-desk")
  const [form, setForm] = useState<{ type: string; nom: string; dossier: string; motif: string; date: string; heure: string } | null>(null)
  const [message, setMessage] = useState("")
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    try {
      if (form.type === "Visiteur") await api("/p2/visiteurs", { body: { nom: form.nom, dossier: form.dossier || undefined, motif: form.motif } })
      if (form.type === "Colis") await api("/p2/colis", { body: { dossier: form.dossier || undefined, description: form.motif } })
      if (form.type === "Rendez-vous") await api("/p2/rendez-vous", { body: { dossier: form.dossier || undefined, motif: form.motif, date: form.date, heure: form.heure } })
      setForm(null); setMessage("Enregistré."); recharger()
    } catch (err) { setMessage(errorMessage(err)) }
  }
  return (
    <div className="flex flex-col gap-4">
      <Err e={erreur || message} />
      <div className="flex justify-end"><button onClick={() => setForm({ type: "Visiteur", nom: "", dossier: "", motif: "", date: new Date().toISOString().slice(0, 10), heure: "08:00" })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Nouvelle entrée</button></div>
      <div className="grid gap-3 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">Visiteurs</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{(data?.visiteurs ?? []).map((v) => <li key={v.id} className="flex justify-between gap-2"><span>{v.nom} · {v.motif}</span><button onClick={async () => { await api(`/p2/visiteurs/${v.id}`, { method: "PATCH" }); recharger() }} className="text-brand">{v.sortieLe ? "Sorti" : "Sortie"}</button></li>)}</ul></section>
        <section className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">Colis</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{(data?.colis ?? []).map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{x.description}</span><button onClick={async () => { await api(`/p2/colis/${x.id}`, { method: "PATCH", body: { retirePar: "Résident" } }); recharger() }} className="text-brand">{x.retireLe ? "Retiré" : "Retirer"}</button></li>)}</ul></section>
        <section className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">Rendez-vous</h3><ul className="mt-2 flex flex-col gap-1.5 text-xs">{(data?.rendezVous ?? []).map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{x.date} {x.heure} · {x.motif}</span><button onClick={async () => { await api(`/p2/rendez-vous/${x.id}`, { method: "PATCH", body: { statut: "Honoré" } }); recharger() }} className="text-brand">{x.statut}</button></li>)}</ul></section>
      </div>
      <ModalDialog isOpen={!!form} onClose={() => setForm(null)} title="Front desk" maxWidth="md">
        {form && <form onSubmit={envoyer} className="flex flex-col gap-3"><Field label="Type"><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>{["Visiteur", "Colis", "Rendez-vous"].map((x) => <option key={x}>{x}</option>)}</select></Field>{form.type === "Visiteur" && <Field label="Nom du visiteur"><input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field>}<Field label="Dossier (facultatif)"><input value={form.dossier} onChange={(e) => setForm({ ...form, dossier: e.target.value })} className={inputClass} /></Field><Field label={form.type === "Colis" ? "Description du colis" : "Motif"}><input required value={form.motif} onChange={(e) => setForm({ ...form, motif: e.target.value })} className={inputClass} /></Field>{form.type === "Rendez-vous" && <div className="grid grid-cols-2 gap-3"><Field label="Date"><input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} /></Field><Field label="Heure"><input type="time" required value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} className={inputClass} /></Field></div>}<PrimaryButton type="submit">Enregistrer</PrimaryButton></form>}
      </ModalDialog>
    </div>
  )
}

// ── Attente, loterie, choix ─────────────────────────────

function Attente() {
  const { data, erreur, recharger } = useCharge<{ items: AttenteItem[]; chambres: { numero: string; batiment: string; libres: number }[] }>("/p2/attente")
  const [choix, setChoix] = useState<Record<string, string>>({})
  const [message, setMessage] = useState("")
  const attribuer = async (numero: string) => {
    const chambre = choix[numero]
    if (!chambre) return
    try { await api(`/p2/attribuer/${numero}`, { body: { chambre } }); setMessage(`Chambre ${chambre} attribuée à ${numero}.`); recharger() } catch (e) { setMessage(errorMessage(e)) }
  }
  return (
    <div className="flex flex-col gap-4">
      <Err e={erreur || message} />
      <div className="flex items-center justify-between gap-2"><p className="text-xs text-muted-foreground">{data?.items.length ?? 0} dossier(s) en attente de chambre.</p><button onClick={async () => { await api("/p2/loterie", { method: "POST" }); recharger() }} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Tirer la loterie</button></div>
      <div className="overflow-x-auto rounded-3xl border border-border bg-card"><table className="w-full min-w-[720px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">Rang</th><th>Dossier</th><th>Étudiant</th><th>Score</th><th>Type</th><th>Chambre</th></tr></thead><tbody>{(data?.items ?? []).map((x) => <tr key={x.numero} className="border-b border-border/50 last:border-0"><td className="px-3 py-1.5">{x.rangLoterie ?? "—"}</td><td>{x.numero}</td><td>{x.etudiant}</td><td>{x.score}</td><td>{x.typeChambre}</td><td className="flex gap-1 py-1"><select value={choix[x.numero] ?? ""} onChange={(e) => setChoix({ ...choix, [x.numero]: e.target.value })} className="h-7 rounded-lg border border-border bg-background px-1 text-[11px]"><option value="">Choisir…</option>{(data?.chambres ?? []).filter((ch) => ch.libres > 0).map((ch) => <option key={ch.numero} value={ch.numero}>{ch.numero} ({ch.libres})</option>)}</select><button onClick={() => attribuer(x.numero)} className="rounded-full bg-primary px-2 text-[10px] font-semibold text-primary-foreground">Attribuer</button></td></tr>)}</tbody></table></div>
    </div>
  )
}

// ── Colocation ──────────────────────────────────────────

function Colocations() {
  const { data, erreur, recharger } = useCharge<ColocationItem[]>("/p2/colocations")
  return <div className="flex flex-col gap-4"><Err e={erreur} /><div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((x) => <article key={x.id} className="rounded-3xl border border-border bg-card p-4"><h3 className="text-sm font-semibold">{x.etudiant} → {x.camaradeMatricule}</h3><p className="text-[11px] text-muted-foreground">{x.dossier} · {x.createdAt}</p><p className="mt-1 text-xs">{x.message}</p><div className="mt-2 flex gap-2"><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{x.statut}</span>{x.statut === "En attente" && <><button onClick={async () => { await api(`/p2/colocations/${x.id}`, { method: "PATCH", body: { statut: "Approuvée" } }); recharger() }} className="text-[11px] text-brand">Approuver</button><button onClick={async () => { await api(`/p2/colocations/${x.id}`, { method: "PATCH", body: { statut: "Refusée" } }); recharger() }} className="text-[11px] text-destructive">Refuser</button></>}</div></article>)}</div></div>
}

// ── Incidents ──────────────────────────────────────────

function Incidents() {
  const { data, erreur, recharger } = useCharge<IncidentItem[]>("/p2/incidents")
  const [cible, setCible] = useState<IncidentItem | null>(null)
  const [form, setForm] = useState({ statut: "Ouvert", suivi: "" })
  return <div className="flex flex-col gap-4"><Err e={erreur} /><div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((i) => <article key={i.id} className="rounded-3xl border border-border bg-card p-4"><div className="flex justify-between gap-2"><h3 className="text-sm font-semibold">{i.type} · {i.gravite}</h3><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{i.statut}</span></div><p className="text-[11px] text-muted-foreground">{i.etudiant ?? "sans étudiant"} · {i.createdAt}</p><p className="mt-1 text-xs">{i.description}</p>{i.suivi && <p className="mt-1 rounded-xl bg-secondary/50 p-2 text-[11px]">{i.suivi}</p>}<button onClick={() => { setCible(i); setForm({ statut: i.statut, suivi: i.suivi ?? "" }) }} className="mt-2 rounded-full border border-border px-3 py-1 text-[11px]">Suivre</button></article>)}</div><ModalDialog isOpen={!!cible} onClose={() => setCible(null)} title="Suivi de l'incident" maxWidth="md">{cible && <form onSubmit={async (e) => { e.preventDefault(); await api(`/p2/incidents/${cible.id}`, { method: "PATCH", body: form }); setCible(null); recharger() }} className="flex flex-col gap-3"><Field label="Statut"><select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })} className={inputClass}>{["Ouvert", "Médiation", "Clos"].map((x) => <option key={x}>{x}</option>)}</select></Field><Field label="Suivi"><textarea value={form.suivi} onChange={(e) => setForm({ ...form, suivi: e.target.value })} className={`${inputClass} min-h-24 resize-none`} /></Field><PrimaryButton type="submit">Enregistrer</PrimaryButton></form>}</ModalDialog></div>
}

// ── Actifs ─────────────────────────────────────────────

function Actifs() {
  const { data, erreur, recharger } = useCharge<ActifItem[]>("/p2/actifs")
  const [form, setForm] = useState<{ nom: string; categorie: string; batiment: string; chambre: string; valeur: number } | null>(null)
  return <div className="flex flex-col gap-4"><Err e={erreur} /><div className="flex justify-end"><button onClick={() => setForm({ nom: "", categorie: "Mobilier", batiment: "", chambre: "", valeur: 0 })} className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Ajouter un actif</button></div><div className="overflow-x-auto rounded-3xl border border-border bg-card"><table className="w-full min-w-[640px] text-xs"><thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">Nom</th><th>Catégorie</th><th>Bât./Chambre</th><th>État</th><th>Valeur</th><th>Garantie</th></tr></thead><tbody>{(data ?? []).map((a) => <tr key={a.id} className="border-b border-border/50 last:border-0"><td className="px-3 py-1.5">{a.nom}</td><td>{a.categorie}</td><td>{a.batiment ?? "—"} / {a.chambre ?? "—"}</td><td>{a.etat}</td><td>{a.valeur.toLocaleString("fr-FR")} F</td><td>{a.garantieFin ?? "—"}</td></tr>)}</tbody></table></div><ModalDialog isOpen={!!form} onClose={() => setForm(null)} title="Nouvel actif" maxWidth="md">{form && <form onSubmit={async (e) => { e.preventDefault(); await api("/p2/actifs", { body: form }); setForm(null); recharger() }} className="flex flex-col gap-3"><Field label="Nom"><input required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={inputClass} /></Field><Field label="Catégorie"><input required value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })} className={inputClass} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Bâtiment"><input value={form.batiment} onChange={(e) => setForm({ ...form, batiment: e.target.value })} className={inputClass} /></Field><Field label="Chambre"><input value={form.chambre} onChange={(e) => setForm({ ...form, chambre: e.target.value })} className={inputClass} /></Field></div><Field label="Valeur (FCFA)"><input type="number" value={form.valeur} onChange={(e) => setForm({ ...form, valeur: Number(e.target.value) })} className={inputClass} /></Field><PrimaryButton type="submit">Enregistrer</PrimaryButton></form>}</ModalDialog></div>
}

// ── Besoins spécifiques ────────────────────────────────

function Besoins() {
  const { data, erreur, recharger } = useCharge<BesoinSpecifiqueItem[]>("/p2/besoins")
  return <div className="flex flex-col gap-4"><Err e={erreur} /><div className="grid gap-3 md:grid-cols-2">{(data ?? []).map((b) => <article key={b.id} className="rounded-3xl border border-border bg-card p-4"><div className="flex justify-between gap-2"><h3 className="text-sm font-semibold">{b.type}</h3><select value={b.statut} onChange={async (e) => { await api(`/p2/besoins/${b.id}`, { method: "PATCH", body: { statut: e.target.value } }); recharger() }} className="h-7 rounded-lg border border-border bg-background px-1 text-[11px]">{["En attente", "Pris en compte", "Clos"].map((s) => <option key={s}>{s}</option>)}</select></div><p className="text-[11px] text-muted-foreground">{b.etudiant} · {b.dossier ?? "sans dossier"}</p><p className="mt-1 text-xs">{b.description}</p>{b.contactUrgence && <p className="mt-1 text-[11px] text-destructive">Urgence : {b.contactUrgence}</p>}</article>)}</div></div>
}

// ── PWA ────────────────────────────────────────────────

function Pwa() {
  const [etat, setEtat] = useState("Vérification…")
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return setEtat("Service worker non supporté.")
    navigator.serviceWorker.ready.then(() => setEtat("Application disponible hors ligne (coquille et ressources statiques).")).catch(() => setEtat("Service worker non actif."))
  }, [])
  return <section className="rounded-3xl border border-border bg-card p-5"><h2 className="flex items-center gap-2 text-sm font-semibold"><Smartphone className="h-4 w-4 text-brand" />Application mobile / hors ligne</h2><p className="mt-2 text-sm text-muted-foreground">{etat}</p><p className="mt-2 text-xs text-muted-foreground">Installez la plateforme depuis le menu du navigateur (« Ajouter à l'écran d'accueil »). Les pages déjà visitées restent consultables en cas de coupure réseau ; les saisies sont renvoyées dès le retour de la connexion.</p></section>
}

const onglets = [
  ["documents", "Documents", FileText, Documents],
  ["front-desk", "Front desk", KeyRound, FrontDesk],
  ["attente", "Attente & choix", Home, Attente],
  ["colocation", "Colocation", UserRound, Colocations],
  ["incidents", "Incidents", ShieldCheck, Incidents],
  ["actifs", "Actifs", Boxes, Actifs],
  ["besoins", "Accessibilité", Wrench, Besoins],
  ["pwa", "PWA", Smartphone, Pwa],
] as const

export default function P2Page() {
  const [onglet, setOnglet] = useState<(typeof onglets)[number][0]>("documents")
  const Actif = onglets.find((o) => o[0] === onglet)![3]
  return (
    <DcouShell title="Services P2" subtitle="Documents, front desk, attente, colocation, incidents, actifs, accessibilité et PWA">
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-full bg-secondary p-1">
        {onglets.map(([cle, label, Icon]) => <button key={cle} onClick={() => setOnglet(cle)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${onglet === cle ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}><Icon className="h-3.5 w-3.5" />{label}</button>)}
      </div>
      <Actif />
    </DcouShell>
  )
}
