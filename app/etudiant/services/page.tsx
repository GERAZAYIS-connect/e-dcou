"use client"

import { useEffect, useState } from "react"
import { MobileTopBar } from "@/components/mobile-frame"
import { EmptyState } from "@/components/shared/empty-state"
import { api, errorMessage } from "@/lib/client/api"
import type { BesoinSpecifiqueItem, ColocationItem, DocumentCoffreItem, IncidentItem } from "@/lib/types"
import { FileText, HeartHandshake, ShieldAlert, Users } from "lucide-react"

type Onglet = "documents" | "colocation" | "incidents" | "besoins"

const onglets: { cle: Onglet; label: string; icon: typeof FileText }[] = [
  { cle: "documents", label: "Documents", icon: FileText },
  { cle: "colocation", label: "Colocation", icon: Users },
  { cle: "incidents", label: "Incidents", icon: ShieldAlert },
  { cle: "besoins", label: "Accessibilité", icon: HeartHandshake },
]

export default function ServicesEtudiantPage() {
  const [onglet, setOnglet] = useState<Onglet>("documents")
  const [documents, setDocuments] = useState<DocumentCoffreItem[]>([])
  const [colocations, setColocations] = useState<ColocationItem[]>([])
  const [incidents, setIncidents] = useState<IncidentItem[]>([])
  const [besoins, setBesoins] = useState<BesoinSpecifiqueItem[]>([])
  const [message, setMessage] = useState("")
  const [coloc, setColoc] = useState({ camaradeMatricule: "", message: "" })
  const [incident, setIncident] = useState({ type: "Conflit", gravite: "Normale", description: "" })
  const [besoin, setBesoin] = useState({ type: "Handicap", description: "", contactUrgence: "" })

  const charger = async () => {
    try {
      const [d, co, i, b] = await Promise.all([
        api<DocumentCoffreItem[]>("/p2/documents"),
        api<ColocationItem[]>("/p2/colocations"),
        api<IncidentItem[]>("/p2/incidents"),
        api<BesoinSpecifiqueItem[]>("/p2/besoins"),
      ])
      setDocuments(d); setColocations(co); setIncidents(i); setBesoins(b)
    } catch (e) {
      setMessage(errorMessage(e))
    }
  }
  useEffect(() => { void charger() }, [])

  const agir = async (action: () => Promise<unknown>, succes: string) => {
    try { await action(); setMessage(succes); await charger() } catch (e) { setMessage(errorMessage(e)) }
  }

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Services & vie résidentielle" />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5 lg:px-8 lg:py-8">
        {message && <p className="rounded-2xl border border-border bg-card px-4 py-3 text-sm">{message}</p>}
        <div className="flex gap-1 overflow-x-auto rounded-full bg-secondary p-1">
          {onglets.map((o) => (
            <button key={o.cle} onClick={() => setOnglet(o.cle)} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${onglet === o.cle ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
              <o.icon className="h-3.5 w-3.5" />{o.label}
            </button>
          ))}
        </div>

        {onglet === "documents" && (
          <section className="flex flex-col gap-2">
            {documents.length === 0 && <EmptyState icon={FileText} title="Aucun document" description="Les attestations et contrats déposés par la DCOU apparaîtront ici." />}
            {documents.map((d) => (
              <article key={d.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><h2 className="text-sm font-semibold">{d.nom} <span className="text-muted-foreground">v{d.version}</span></h2><p className="text-[11px] text-muted-foreground">{d.type} · {d.dossier}</p></div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${d.statut === "Signé" ? "bg-brand/15 text-brand" : "bg-amber-500/15 text-amber-700"}`}>{d.statut}</span>
                </div>
                {d.statut !== "Signé" && <button onClick={() => agir(() => api(`/p2/documents/${d.id}/signer`, { method: "POST" }), "Document signé.")} className="mt-2 rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground">Signer</button>}
              </article>
            ))}
          </section>
        )}

        {onglet === "colocation" && (
          <section className="flex flex-col gap-3">
            <form onSubmit={(e) => { e.preventDefault(); void agir(() => api("/p2/colocations", { body: coloc }), "Demande de colocation envoyée.").then(() => setColoc({ camaradeMatricule: "", message: "" })) }} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold">Demander une colocation</h2>
              <input required value={coloc.camaradeMatricule} onChange={(e) => setColoc({ ...coloc, camaradeMatricule: e.target.value })} placeholder="Matricule du camarade" className="h-9 rounded-xl border border-border bg-background px-3 text-sm" />
              <textarea value={coloc.message} onChange={(e) => setColoc({ ...coloc, message: e.target.value })} placeholder="Message (facultatif)" className="min-h-16 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
              <button className="self-start rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Envoyer</button>
            </form>
            {colocations.map((x) => <div key={x.id} className="rounded-2xl border border-border bg-card p-3 text-xs"><p className="font-semibold">{x.etudiant} → {x.camaradeMatricule}</p><p className="text-muted-foreground">{x.message}</p><span className="mt-1 inline-block rounded-full bg-secondary px-2 py-0.5 text-[10px]">{x.statut}</span></div>)}
          </section>
        )}

        {onglet === "incidents" && (
          <section className="flex flex-col gap-3">
            <form onSubmit={(e) => { e.preventDefault(); void agir(() => api("/p2/incidents", { body: incident }), "Incident signalé.").then(() => setIncident({ type: "Conflit", gravite: "Normale", description: "" })) }} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold">Signaler un incident</h2>
              <div className="grid grid-cols-2 gap-2">
                <select value={incident.type} onChange={(e) => setIncident({ ...incident, type: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-sm">{["Conflit", "Sécurité", "Bien-être", "Dégât", "Autre"].map((x) => <option key={x}>{x}</option>)}</select>
                <select value={incident.gravite} onChange={(e) => setIncident({ ...incident, gravite: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-sm">{["Basse", "Normale", "Haute", "Critique"].map((x) => <option key={x}>{x}</option>)}</select>
              </div>
              <textarea required value={incident.description} onChange={(e) => setIncident({ ...incident, description: e.target.value })} placeholder="Décrivez la situation" className="min-h-20 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
              <button className="self-start rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Envoyer</button>
            </form>
            {incidents.map((i) => <div key={i.id} className="rounded-2xl border border-border bg-card p-3 text-xs"><div className="flex justify-between gap-2"><p className="font-semibold">{i.type} · {i.gravite}</p><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{i.statut}</span></div><p className="mt-1 text-muted-foreground">{i.description}</p>{i.suivi && <p className="mt-1 rounded-lg bg-secondary/50 p-2">{i.suivi}</p>}</div>)}
          </section>
        )}

        {onglet === "besoins" && (
          <section className="flex flex-col gap-3">
            <form onSubmit={(e) => { e.preventDefault(); void agir(() => api("/p2/besoins", { body: besoin }), "Besoin transmis.").then(() => setBesoin({ type: "Handicap", description: "", contactUrgence: "" })) }} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
              <h2 className="text-sm font-semibold">Besoin spécifique / accessibilité</h2>
              <select value={besoin.type} onChange={(e) => setBesoin({ ...besoin, type: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-2 text-sm">{["Handicap", "Animal d'assistance", "Santé", "Urgence", "Autre"].map((x) => <option key={x}>{x}</option>)}</select>
              <textarea required value={besoin.description} onChange={(e) => setBesoin({ ...besoin, description: e.target.value })} placeholder="Décrivez votre besoin" className="min-h-20 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
              <input value={besoin.contactUrgence} onChange={(e) => setBesoin({ ...besoin, contactUrgence: e.target.value })} placeholder="Contact d'urgence (facultatif)" className="h-9 rounded-xl border border-border bg-background px-3 text-sm" />
              <button className="self-start rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Transmettre</button>
            </form>
            {besoins.map((b) => <div key={b.id} className="rounded-2xl border border-border bg-card p-3 text-xs"><div className="flex justify-between gap-2"><p className="font-semibold">{b.type}</p><span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">{b.statut}</span></div><p className="mt-1 text-muted-foreground">{b.description}</p>{b.contactUrgence && <p className="mt-1 text-destructive">Urgence : {b.contactUrgence}</p>}</div>)}
          </section>
        )}
      </main>
    </div>
  )
}
