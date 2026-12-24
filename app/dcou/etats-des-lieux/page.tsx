"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useEtatsDesLieuxStore } from "@/lib/etat-des-lieux-store"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { ELEMENTS_ETAT_DES_LIEUX, type EtatDesLieuxItem, type EtatElementNiveau } from "@/lib/types"
import { CheckCircle2, ClipboardCheck, Loader2, PenLine, Save, Search } from "lucide-react"

type LigneForm = { cle: string; label: string; etat: EtatElementNiveau; commentaire: string }

const niveaux: EtatElementNiveau[] = ["Bon", "Usé", "Endommagé", "Manquant"]
const niveauStyle: Record<EtatElementNiveau, string> = {
  Bon: "bg-secondary text-secondary-foreground",
  Usé: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  Endommagé: "bg-destructive/10 text-destructive",
  Manquant: "bg-destructive/10 text-destructive",
}
const elementsAnglais: Record<(typeof ELEMENTS_ETAT_DES_LIEUX)[number]["cle"], string> = {
  lit: "Bed and bed base",
  matelas: "Mattress",
  table: "Table",
  chaise: "Chair",
  armoire: "Wardrobe",
  ventilateur: "Fan",
  ampoules: "Light bulbs / lighting",
  prises: "Electrical sockets",
  robinet: "Tap",
  douche_wc: "Shower / toilet",
  porte: "Door and lock",
  fenetre: "Window / glazing",
  sol: "Floor",
  murs: "Walls and ceiling",
  cle: "Room key",
}

const lignesParDefaut = (item?: EtatDesLieuxItem): LigneForm[] =>
  ELEMENTS_ETAT_DES_LIEUX.map((e) => {
    const existant = item?.elements.find((x) => x.cle === e.cle)
    return { cle: e.cle, label: e.label, etat: existant?.etat ?? "Bon", commentaire: existant?.commentaire ?? "" }
  })

export default function EtatsDesLieuxAdminPage() {
  const { t, s, intl } = useI18n()
  const { items, candidats, isLoaded, enregistrer, signer } = useEtatsDesLieuxStore()
  const [form, setForm] = useState({
    dossier: "",
    type: "Entrée" as "Entrée" | "Sortie",
    elements: lignesParDefaut(),
    observations: "",
    eau: "",
    elec: "",
    caution: 0,
  })
  const [recherche, setRecherche] = useState("")
  const [enCours, setEnCours] = useState<string | null>(null)
  const [erreur, setErreur] = useState("")
  const [enregistre, setEnregistre] = useState(false)

  const dateLisible = (date?: string) => date ? new Date(date.includes("T") ? date : date.replace(" ", "T") + "Z").toLocaleString(intl) : "—"
  const condition = (etat: EtatElementNiveau) => etat === "Endommagé" ? t(etat, "Damaged") : s(etat)
  const element = (cle: string, label: string) => {
    const canonique = ELEMENTS_ETAT_DES_LIEUX.find((x) => x.cle === cle)
    return canonique && canonique.label === label ? t(label, elementsAnglais[canonique.cle]) : label
  }

  const charger = (item: EtatDesLieuxItem) => {
    setForm({
      dossier: item.dossier,
      type: item.type,
      elements: lignesParDefaut(item),
      observations: item.observations,
      eau: item.compteurEau ?? "",
      elec: item.compteurElectricite ?? "",
      caution: item.cautionRetention,
    })
    setEnregistre(false)
    setErreur("")
  }

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault()
    setEnCours("form")
    setErreur("")
    setEnregistre(false)
    try {
      await enregistrer({
        dossier: form.dossier,
        type: form.type,
        elements: form.elements,
        observations: form.observations,
        compteurEau: form.eau,
        compteurElectricite: form.elec,
        cautionRetention: form.caution,
      })
      setEnregistre(true)
    } catch (err) {
      setErreur(errorMessage(err))
    }
    setEnCours(null)
  }

  const signerAgent = async (item: EtatDesLieuxItem) => {
    setEnCours(item.id)
    setErreur("")
    try {
      await signer(item.id, "signer")
    } catch (err) {
      setErreur(errorMessage(err))
    }
    setEnCours(null)
  }

  const filtres = items.filter((i) => {
    const q = recherche.trim().toLowerCase()
    return !q || `${i.etudiant} ${i.matricule} ${i.dossier} ${i.chambre}`.toLowerCase().includes(q)
  })
  const aTraiter = filtres.filter((i) => i.statut !== "Signé")

  return (
    <DcouShell title={t("États des lieux", "Move-in / move-out inspections")} subtitle={t("Contrôle des chambres à l'entrée et à la sortie · signatures numériques", "Room checks at move-in and move-out · digital signatures")}>
      {(erreur || enregistre) && (
        <div className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${erreur ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-brand/30 bg-brand/5 text-brand"}`}>
          {erreur ? `${t("L’action a échoué.", "The action failed.")} ${erreur}` : t("État des lieux enregistré. Il attend les signatures de l'agent et de l'étudiant.", "Inspection saved. It is awaiting the staff and student signatures.")}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[390px_1fr]">
        <form onSubmit={soumettre} className="flex h-fit flex-col gap-3 rounded-3xl border border-border bg-card p-5 lg:sticky lg:top-6">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-brand" />
            <h2 className="font-semibold tracking-tight">{t("Nouvel état des lieux", "New inspection")}</h2>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("Résident", "Student")}
            <select
              required
              value={form.dossier}
              onChange={(e) => setForm({ ...form, dossier: e.target.value })}
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
            >
              <option value="">{t("Choisir un dossier…", "Select an application…")}</option>
              {candidats.map((c) => (
                <option key={c.numero} value={c.numero}>
                  {c.chambre} · {c.etudiant} ({c.numero})
                </option>
              ))}
            </select>
          </label>

          <div className="flex gap-2">
            {(["Entrée", "Sortie"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setForm({ ...form, type })}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${form.type === type ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-accent"}`}
              >
                {s(type)}
              </button>
            ))}
          </div>

          <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
            {form.elements.map((e, i) => (
              <div key={e.cle} className="rounded-xl border border-border/70 px-2.5 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs">{element(e.cle, e.label)}</span>
                  <select
                    aria-label={t(`État : ${element(e.cle, e.label)}`, `Condition: ${element(e.cle, e.label)}`)}
                    value={e.etat}
                    onChange={(ev) => {
                      const elements = form.elements.map((x, j) => (j === i ? { ...x, etat: ev.target.value as EtatElementNiveau } : x))
                      setForm({ ...form, elements })
                    }}
                    className="h-7 rounded-lg border border-border bg-background px-1.5 text-[11px] outline-none focus:border-primary"
                  >
                    {niveaux.map((n) => <option key={n} value={n}>{condition(n)}</option>)}
                  </select>
                </div>
                {e.etat !== "Bon" && (
                  <input
                    value={e.commentaire}
                    onChange={(ev) => {
                      const elements = form.elements.map((x, j) => (j === i ? { ...x, commentaire: ev.target.value } : x))
                      setForm({ ...form, elements })
                    }}
                    aria-label={t(`Précision : ${element(e.cle, e.label)}`, `Details: ${element(e.cle, e.label)}`)}
                    placeholder={t("Précision (facultatif)", "Details (optional)")}
                    className="mt-1.5 h-7 w-full rounded-lg border border-border bg-background px-2 text-[11px] outline-none focus:border-primary"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              {t("Compteur eau", "Water meter reading")}
              <input value={form.eau} onChange={(e) => setForm({ ...form, eau: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary" />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              {t("Compteur électricité", "Electricity meter reading")}
              <input value={form.elec} onChange={(e) => setForm({ ...form, elec: e.target.value })} className="h-9 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary" />
            </label>
          </div>

          {form.type === "Sortie" && (
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              {t("Retenue sur caution (FCFA)", "Deposit deduction (FCFA)")}
              <input type="number" min={0} value={form.caution} onChange={(e) => setForm({ ...form, caution: Number(e.target.value) })} className="h-9 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary" />
            </label>
          )}

          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("Observations", "Notes")}
            <textarea value={form.observations} onChange={(e) => setForm({ ...form, observations: e.target.value })} className="min-h-16 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
          </label>

          <button type="submit" disabled={enCours === "form" || !form.dossier} className="flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-60">
            {enCours === "form" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {t("Enregistrer", "Save")}
          </button>
        </form>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold">{aTraiter.length.toLocaleString(intl)}</span>
              <span className="text-muted-foreground">{t(`à traiter sur ${items.length.toLocaleString(intl)}`, `pending out of ${items.length.toLocaleString(intl)}`)}</span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t("Étudiant, dossier, chambre…", "Student, application, room…")} aria-label={t("Rechercher un état des lieux", "Search inspections")} className="h-9 w-56 rounded-full border border-border bg-background pl-8 pr-3 text-xs outline-none focus:border-primary" />
            </div>
          </div>

          {isLoaded && filtres.length === 0 && (
            <p className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{t("Aucun état des lieux pour cette recherche.", "No inspections match this search.")}</p>
          )}

          {filtres.map((item) => {
            const ecarts = item.elements.filter((e) => e.etat !== "Bon")
            return (
              <section key={item.id} className="rounded-3xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{item.etudiant}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.matricule} · {t("dossier", "application")} {item.dossier} · {t("chambre", "room")} {item.chambre} · {t("Bât.", "Building")} {item.batiment}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold">{s(item.type)}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${item.statut === "Signé" ? "bg-brand/15 text-brand" : item.statut === "Contesté" ? "bg-destructive/10 text-destructive" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>{s(item.statut)}</span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ecarts.length === 0 ? (
                    <span className="flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-[10px] font-medium text-brand"><CheckCircle2 className="h-3 w-3" />{t("Tous les éléments sont bons", "All items are in good condition")}</span>
                  ) : (
                    ecarts.map((e) => (
                      <span key={e.cle} className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${niveauStyle[e.etat]}`}>
                        {t(`${element(e.cle, e.label)} : ${condition(e.etat)}`, `${element(e.cle, e.label)}: ${condition(e.etat)}`)}{e.commentaire ? ` · ${e.commentaire}` : ""}
                      </span>
                    ))
                  )}
                </div>

                {item.observations && <p className="mt-2 rounded-xl bg-secondary/60 p-2.5 text-xs leading-relaxed">{item.observations}</p>}
                <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-muted-foreground">
                  <span>{t("Agent :", "Staff member:")} {item.effectuePar ?? "—"}</span>
                  <span>{t("Créé :", "Created:")} {dateLisible(item.createdAt)}</span>
                  <span>{t("Signature agent :", "Staff signature:")} {dateLisible(item.signeAgentLe)}</span>
                  <span>{t("Signature étudiant :", "Student signature:")} {dateLisible(item.signeEtudiantLe)}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {!item.signeAgentLe && item.statut !== "Contesté" && (
                    <button onClick={() => signerAgent(item)} disabled={enCours === item.id} className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground disabled:opacity-60">
                      {enCours === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <PenLine className="h-3 w-3" />}
                      {t("Signer côté agent", "Sign as staff")}
                    </button>
                  )}
                  {!item.signeAgentLe && !item.signeEtudiantLe && (
                    <button onClick={() => charger(item)} className="rounded-full border border-border px-3 py-1.5 text-[11px] font-medium text-muted-foreground hover:bg-accent">{t("Modifier", "Edit")}</button>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </DcouShell>
  )
}
