"use client"

import { useMemo, useState } from "react"
import { useSession } from "@/lib/client/stores"
import { useVieCiteStore } from "@/lib/vie-cite-store"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { mandatLabels, type MandatRole, type NettoyageParticipant, type NettoyagePlanningItem } from "@/lib/types"
import { CalendarDays, CheckCircle2, ClipboardCheck, Megaphone, Send, ShieldCheck, Trash2, Users } from "lucide-react"

function prochainSamedi(): string {
  const d = new Date()
  const delta = (6 - d.getDay() + 7) % 7
  d.setDate(d.getDate() + delta)
  return d.toISOString().slice(0, 10)
}

const zoneParDefaut = "Parties communes"
type Message = readonly [fr: string, en: string]

const erreursEn: ReadonlyMap<string, string> = new Map([
  ["Bâtiment introuvable.", "Building not found."],
  ["Cet étudiant ne réside pas dans ce bâtiment.", "This student does not live in this building."],
  ["Cet étudiant a déjà un mandat actif.", "This student already holds an active appointment."],
  ["Ce poste est déjà pourvu.", "This position is already filled."],
  ["Mandat introuvable.", "Appointment not found."],
  ["Ce mandat n'est pas dans votre bâtiment.", "This appointment is not in your building."],
  ["Aucun bâtiment ne vous est affecté.", "You have not been assigned a building."],
  ["Aucun mandat actif.", "You do not hold an active appointment."],
  ["Vous ne pouvez pas organiser ce bâtiment.", "You cannot schedule cleaning for this building."],
  ["Date invalide (AAAA-MM-JJ).", "Invalid date (YYYY-MM-DD)."],
  ["Date invalide.", "Invalid date."],
  ["Le nettoyage a lieu le samedi ou le dimanche.", "Cleaning takes place on Saturday or Sunday."],
  ["La date est déjà passée.", "This date has already passed."],
  ["Un planning existe déjà pour ce bâtiment à cette date.", "A schedule already exists for this building on that date."],
  ["Aucun résident à affecter dans ce bâtiment.", "There are no residents to assign in this building."],
  ["Planning introuvable.", "Schedule not found."],
  ["Vous ne pouvez pas modifier ce planning.", "You cannot change this schedule."],
  ["Participation introuvable.", "Cleaning assignment not found."],
  ["Cette affectation ne vous appartient pas.", "This assignment is not yours."],
  ["Une excuse doit être justifiée.", "Give a reason for your absence."],
  ["Vous ne pouvez pas publier dans ce bâtiment.", "You cannot post announcements for this building."],
])

const statutStyle: Record<string, string> = {
  "À faire": "bg-secondary text-secondary-foreground",
  Présent: "bg-brand/15 text-brand",
  Absent: "bg-destructive/10 text-destructive",
  Excusé: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
}

export function VieCitePanel() {
  const { t, s, intl } = useI18n()
  const { user } = useSession()
  const {
    mesMandats, mandats, plannings, annonces, residents, batiments, peutNommer, peutGerer, batiment, isLoaded,
    nommer, revoquer, planifier, changerPlanning, repondre, annoncer,
  } = useVieCiteStore()
  const [bat, setBat] = useState("")
  const [mandat, setMandat] = useState({ userId: "", role: "DELEGUE_BATIMENT" as MandatRole, niveau: 1 })
  const [planning, setPlanning] = useState<{ date: string; zone: string | null }>({ date: prochainSamedi(), zone: null })
  const [annonce, setAnnonce] = useState({ titre: "", message: "" })
  const [excuse, setExcuse] = useState<{ id: string; motif: string } | null>(null)
  const [erreur, setErreur] = useState("")
  const [message, setMessage] = useState<Message | null>(null)
  const [enCours, setEnCours] = useState<string | null>(null)

  const batimentChoisi = bat || batiment || batiments[0]?.code || ""
  const niveauxBatiment = batiments.find((b) => b.code === batimentChoisi)?.niveaux ?? 1
  const residentsChoisis = useMemo(
    () => residents.filter((r) => !batimentChoisi || r.batiment === batimentChoisi),
    [residents, batimentChoisi],
  )
  const dateLibelle = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(intl, { weekday: "long", day: "2-digit", month: "long", year: "numeric" })
  const nomMandat = (role: MandatRole) => t(mandatLabels[role], role === "DELEGUE_BATIMENT" ? "Building representative" : "Floor representative")
  const nomBatiment = (code: string) => t(`Bâtiment ${code}`, `Building ${code}`)
  const batimentAbrege = (code: string) => t(`Bât. ${code}`, `Bldg ${code}`)
  const nomNiveau = (niveau: number) => t(`niveau ${niveau}`, `floor ${niveau}`)
  const niveauAbrege = (niveau: number) => t(`N${niveau}`, `F${niveau}`)
  const zoneLibelle = (zone: string) => zone === zoneParDefaut ? t(zoneParDefaut, "Common areas") : zone
  const statutPlanning = (statut: NettoyagePlanningItem["statut"]) =>
    statut === "Planifié" ? t(statut, "Scheduled") : statut === "Terminé" ? t(statut, "Completed") : s(statut)
  const statutParticipant = (statut: NettoyageParticipant["statut"]) =>
    statut === "À faire" ? t(statut, "Pending") : statut === "Excusé" ? t(statut, "Excused") : s(statut)

  const agir = async (cle: string, action: () => Promise<unknown>, succes: Message) => {
    setEnCours(cle)
    setErreur("")
    setMessage(null)
    try {
      await action()
      setMessage(succes)
    } catch (e) {
      setErreur(errorMessage(e))
    }
    setEnCours(null)
  }

  const reponseParticipant = (p: NettoyageParticipant) => {
    if (p.userId !== user?.id) return null
    if (excuse?.id === p.id)
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void agir(`p-${p.id}`, () => repondre(p.id, "Excusé", excuse.motif), ["Excuse transmise.", "Absence request submitted."]).then(() => setExcuse(null))
          }}
          className="mt-2 flex gap-1.5"
        >
          <input required value={excuse.motif} onChange={(e) => setExcuse({ id: p.id, motif: e.target.value })} placeholder={t("Motif de l'absence", "Reason for absence")} aria-label={t("Motif de l'absence", "Reason for absence")} className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-[11px] outline-none focus:border-primary" />
          <button className="rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground">{t("Envoyer", "Send")}</button>
        </form>
      )
    if (p.statut !== "À faire") return null
    return (
      <div className="mt-2 flex gap-1.5">
        <button onClick={() => agir(`p-${p.id}`, () => repondre(p.id, "Présent"), ["Présence confirmée.", "Attendance confirmed."])} className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">{t("Je serai présent", "I will attend")}</button>
        <button onClick={() => setExcuse({ id: p.id, motif: "" })} className="rounded-full border border-border px-3 py-1 text-[11px] font-medium text-muted-foreground">{t("Demander une excuse", "Request an absence")}</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {(erreur || message) && (
        <p className={`rounded-2xl border px-4 py-3 text-sm ${erreur ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-brand/30 bg-brand/5 text-brand"}`}>
          {erreur ? t(erreur, erreursEn.get(erreur) ?? "The action could not be completed.") : message && t(...message)}
        </p>
      )}

      {mesMandats.length > 0 && (
        <section className="rounded-3xl border border-brand/30 bg-brand/5 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-brand"><ShieldCheck className="h-4 w-4" />{t("Vos mandats", "Your appointments")}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {mesMandats.map((m) => (
              <span key={m.id} className="rounded-full bg-brand/15 px-3 py-1 text-xs font-medium text-brand">
                {nomMandat(m.role)} · {batimentAbrege(m.batiment)}{m.niveau ? ` · ${nomNiveau(m.niveau)}` : ""}
              </span>
            ))}
          </div>
        </section>
      )}

      {peutNommer && (
        <section className="rounded-3xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4 text-brand" />{t("Nommer un délégué ou un chef de palier", "Appoint a building or floor representative")}</div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {batiments.length > 1 && (
              <select value={batimentChoisi} onChange={(e) => setBat(e.target.value)} aria-label={t("Bâtiment", "Building")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
                {batiments.map((b) => <option key={b.code} value={b.code}>{nomBatiment(b.code)} · {b.nom}</option>)}
              </select>
            )}
            <select value={mandat.userId} onChange={(e) => setMandat({ ...mandat, userId: e.target.value })} aria-label={t("Résident", "Resident")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
              <option value="">{t("Choisir un résident…", "Choose a resident…")}</option>
              {residentsChoisis.map((r) => <option key={r.userId} value={r.userId}>{r.chambre} · {r.etudiant}{r.mandat ? ` (${nomMandat(r.mandat)})` : ""}</option>)}
            </select>
            <select value={mandat.role} onChange={(e) => setMandat({ ...mandat, role: e.target.value as MandatRole })} aria-label={t("Mandat", "Appointment")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
              <option value="DELEGUE_BATIMENT">{nomMandat("DELEGUE_BATIMENT")}</option>
              <option value="CHEF_PALIER">{nomMandat("CHEF_PALIER")}</option>
            </select>
            {mandat.role === "CHEF_PALIER" && (
              <select value={mandat.niveau} onChange={(e) => setMandat({ ...mandat, niveau: Number(e.target.value) })} aria-label={t("Niveau", "Floor")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
                {Array.from({ length: niveauxBatiment }, (_, i) => <option key={i + 1} value={i + 1}>{t(`Niveau ${i + 1}`, `Floor ${i + 1}`)}</option>)}
              </select>
            )}
          </div>
          <button
            onClick={() => agir("mandat", () => nommer({ userId: Number(mandat.userId), role: mandat.role, batiment: batimentChoisi, niveau: mandat.role === "CHEF_PALIER" ? mandat.niveau : undefined }), ["Mandat attribué.", "Appointment confirmed."])}
            disabled={!mandat.userId || enCours === "mandat"}
            className="mt-3 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
          >
            {t("Nommer", "Appoint")}
          </button>

          {mandats.length > 0 && (
            <div className="mt-4 flex flex-col gap-1.5">
              {mandats.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-xs">
                  <span><strong>{m.etudiant}</strong> · {nomMandat(m.role)} · {batimentAbrege(m.batiment)}{m.niveau ? ` · ${niveauAbrege(m.niveau)}` : ""}</span>
                  <button onClick={() => agir(`m-${m.id}`, () => revoquer(m.id), ["Mandat révoqué.", "Appointment revoked."])} disabled={enCours === `m-${m.id}`} aria-label={t("Révoquer", "Revoke appointment")} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {peutGerer && (
        <section className="rounded-3xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-brand" />{t("Planifier le nettoyage du week-end", "Schedule weekend cleaning")}</div>
          <p className="mt-1 text-[11px] text-muted-foreground">{t("Obligatoire pour tous les résidents : les équipes tournent automatiquement, samedi ou dimanche.", "All residents must take part. Teams rotate automatically on Saturday or Sunday.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {batiments.length > 1 && (
              <select value={batimentChoisi} onChange={(e) => setBat(e.target.value)} aria-label={t("Bâtiment", "Building")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs">
                {batiments.map((b) => <option key={b.code} value={b.code}>{nomBatiment(b.code)}</option>)}
              </select>
            )}
            <input type="date" value={planning.date} onChange={(e) => setPlanning({ ...planning, date: e.target.value })} aria-label={t("Date du nettoyage", "Cleaning date")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs" />
            <input value={planning.zone ?? zoneLibelle(zoneParDefaut)} onChange={(e) => setPlanning({ ...planning, zone: e.target.value })} placeholder={t("Zone à nettoyer", "Area to clean")} aria-label={t("Zone à nettoyer", "Area to clean")} className="h-9 min-w-40 flex-1 rounded-xl border border-border bg-background px-3 text-xs" />
            <button onClick={() => agir("planning", () => planifier({ batiment: batimentChoisi, date: planning.date, zone: planning.zone ?? zoneParDefaut }), ["Planning créé.", "Cleaning scheduled."])} disabled={enCours === "planning"} className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60">{t("Planifier", "Schedule")}</button>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="flex items-center gap-2 px-1 text-sm font-semibold"><ClipboardCheck className="h-4 w-4 text-brand" />{t("Plannings de nettoyage", "Cleaning schedules")}</h3>
        {isLoaded && plannings.length === 0 && <p className="rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">{t("Aucun planning.", "No cleaning scheduled.")}</p>}
        {plannings.map((p) => (
          <article key={p.id} className="rounded-3xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold capitalize">{dateLibelle(p.date)} · {t(p.jour, p.jour === "Samedi" ? "Saturday" : "Sunday")}</p>
                <p className="text-[11px] text-muted-foreground">{nomBatiment(p.batiment)} · {zoneLibelle(p.zone)} · {t("organisé par", "organised by")} {p.organisateur ?? "DCOU"}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold">{statutPlanning(p.statut)}</span>
                {peutGerer && p.statut === "Planifié" && (
                  <button onClick={() => agir(`pl-${p.id}`, () => changerPlanning(p.id, "Terminé"), ["Planning clôturé.", "Cleaning marked as complete."])} className="rounded-full border border-border px-2.5 py-1 text-[10px] font-medium hover:bg-accent">{t("Terminer", "Mark complete")}</button>
                )}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.participants.map((x) => (
                <span key={x.id} className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${statutStyle[x.statut] ?? ""}`}>
                  {x.etudiant} · {statutParticipant(x.statut)}
                </span>
              ))}
            </div>
            {p.participants.map((x) => <div key={x.id}>{reponseParticipant(x)}</div>)}
            {p.notes && <p className="mt-2 text-xs text-muted-foreground">{p.notes}</p>}
          </article>
        ))}
      </section>

      <section className="rounded-3xl border border-border bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Megaphone className="h-4 w-4 text-brand" />{t("Annonces de la cité", "Residence announcements")}</h3>
        {peutGerer && (
          <div className="mt-3 flex flex-col gap-2">
            <input value={annonce.titre} onChange={(e) => setAnnonce({ ...annonce, titre: e.target.value })} placeholder={t("Titre", "Title")} aria-label={t("Titre", "Title")} className="h-9 rounded-xl border border-border bg-background px-3 text-xs" />
            <textarea value={annonce.message} onChange={(e) => setAnnonce({ ...annonce, message: e.target.value })} placeholder={t("Message aux résidents…", "Message to residents…")} aria-label={t("Message aux résidents", "Message to residents")} className="min-h-16 rounded-xl border border-border bg-background px-3 py-2 text-xs" />
            <button onClick={() => agir("annonce", () => annoncer({ batiment: batimentChoisi, titre: annonce.titre, message: annonce.message }), ["Annonce publiée.", "Announcement published."]).then(() => setAnnonce({ titre: "", message: "" }))} disabled={!annonce.titre.trim() || !annonce.message.trim() || enCours === "annonce"} className="flex items-center gap-1.5 self-start rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"><Send className="h-3 w-3" />{t("Publier", "Publish")}</button>
          </div>
        )}
        <div className="mt-3 flex flex-col gap-2">
          {annonces.map((a) => (
            <div key={a.id} className="rounded-2xl bg-secondary/40 p-3">
              <p className="text-xs font-semibold">{a.titre}{a.niveau ? ` · ${nomNiveau(a.niveau)}` : ""}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{a.message}</p>
              <p className="mt-1 text-[10px] text-muted-foreground/70">{a.auteur} · {batimentAbrege(a.batiment)}</p>
            </div>
          ))}
        </div>
      </section>

      {mandats.length > 0 && !peutNommer && (
        <section className="rounded-3xl border border-border bg-card p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4 text-brand" />{t("Vos représentants", "Your representatives")}</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {mandats.map((m) => <span key={m.id} className="rounded-full bg-secondary px-2.5 py-1 text-[11px]">{m.etudiant} · {nomMandat(m.role)}{m.niveau ? ` ${niveauAbrege(m.niveau)}` : ""}</span>)}
          </div>
        </section>
      )}

      {isLoaded && plannings.some((p) => p.participants.some((x) => x.userId === user?.id && x.statut === "À faire")) && (
        <p className="flex items-center gap-1.5 rounded-2xl bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-700 dark:text-amber-400">
          <CheckCircle2 className="h-3.5 w-3.5" />{t("Vous avez un nettoyage de week-end à confirmer.", "Please confirm your attendance for weekend cleaning.")}
        </p>
      )}
    </div>
  )
}
