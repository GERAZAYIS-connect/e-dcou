"use client"

import { useState } from "react"
import Link from "next/link"
import { recapitulatifPdf } from "@/lib/client/pdf"
import { useParams } from "next/navigation"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { DcouShell } from "@/components/dcou-shell"
import { useChambres, useSession } from "@/lib/client/stores"
import { INSTRUCTION } from "@/lib/types"
import { errorMessage } from "@/lib/client/api"
import { useDossiersStore, type DossierRecord } from "@/lib/dossier-store"
import { StatusBadge } from "@/components/shared/status-badge"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import {
  ChevronLeft,
  Phone,
  Mail,
  Cake,
  GraduationCap,
  CalendarDays,
  BedDouble,
  FileCheck2,
  Clock,
  CheckCircle2,
  Circle,
  XCircle,
  Printer,
  Download,
  UserCheck,
  UserX,
  MessageSquare,
  Send,
  ArrowRight,
  AlertTriangle,
  Eye,
  ShieldCheck,
  MapPin,
} from "lucide-react"

export default function DossierDetailPage() {
  const params = useParams()
  const numero = decodeURIComponent(params.numero as string)
  const { dossiers, isLoaded, updateStatus, assignRoom, addNote, updatePieceStatus, traiterRecours } = useDossiersStore()
  const { user } = useSession()
  // La commission consulte le dossier ; seuls l'administrateur et le gestionnaire l'instruisent.
  const instruit = !!user && INSTRUCTION.includes(user.role)
  const { batiments, chambres } = useChambres(instruit)

  // Find the dossier in live store
  const d = dossiers.find((item) => item.numero === numero)

  const [notification, setNotification] = useState<{ type: "success" | "error" | "info"; message: string; detail?: string } | null>(null)
  
  // Note state
  const [showNote, setShowNote] = useState(false)
  const [noteText, setNoteText] = useState("")

  // Room attribution state
  const [showAttribution, setShowAttribution] = useState(false)
  const [selectedBatiment, setSelectedBatiment] = useState("")
  const [selectedChambre, setSelectedChambre] = useState("")
  const [reponseRecours, setReponseRecours] = useState("")

  // Refusal Modal state
  const [showRefuseModal, setShowRefuseModal] = useState(false)
  const [refusalReason, setRefusalReason] = useState("")

  if (!isLoaded) {
    return (
      <DcouShell title="Chargement du dossier…" subtitle="Veuillez patienter">
        <div className="flex items-center justify-center py-16">
          <p className="text-sm text-muted-foreground animate-pulse">Chargement des données du dossier {numero}…</p>
        </div>
      </DcouShell>
    )
  }

  if (!d) {
    return (
      <DcouShell title="Dossier introuvable" subtitle="Ce numéro de dossier n'existe pas">
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <AlertTriangle className="h-12 w-12 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm text-muted-foreground">Aucun dossier trouvé pour le numéro {numero}.</p>
          <Link
            href="/dcou/dossiers"
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            Retour à la liste des dossiers
          </Link>
        </div>
      </DcouShell>
    )
  }

  const paiementTotal = d.paiement?.total ?? 0
  const paiementPaye = d.paiement?.paye ?? 0
  const pctPaiement = paiementTotal > 0 ? Math.round((paiementPaye / paiementTotal) * 100) : 0

  const infos = [
    { icon: Phone, label: "Téléphone", value: d.telephone || "—" },
    { icon: Mail, label: "Email", value: d.email || "—" },
    { icon: Cake, label: "Date de naissance", value: [d.dateNaissance, d.lieuNaissance].filter(Boolean).join(" · ") || "—" },
    { icon: GraduationCap, label: "Filière / Niveau", value: `${d.faculte || "—"} · ${d.niveau || "—"}` },
    { icon: CalendarDays, label: "Année académique", value: d.anneeAcademique || "—" },
    { icon: MapPin, label: "Adresse familiale", value: d.adresseFamille || "—" },
  ]

  // Exécute une action serveur puis affiche le résultat (ou le motif du refus).
  const run = async (
    action: () => Promise<unknown>,
    ok: { type: "success" | "error" | "info"; message: string; detail?: string },
  ) => {
    try {
      await action()
      setNotification(ok)
    } catch (e) {
      setNotification({ type: "error", message: "Action impossible", detail: errorMessage(e) })
    }
  }

  const handleRetenir = () =>
    run(() => updateStatus(d.numero, "Retenu", "Dossier validé et pré-sélectionné par l'agent instructeur"), {
      type: "success",
      message: "Dossier retenu",
      detail: `Le dossier ${d.numero} est maintenant marqué comme Retenu.`,
    })

  const handleEnExamen = () =>
    run(() => updateStatus(d.numero, "En examen", "Dossier transmis aux membres de la commission d'attribution"), {
      type: "info",
      message: "Dossier envoyé en commission",
      detail: "Le dossier a été transmis pour vote et délibération.",
    })

  const handleConfirmRefusal = () => {
    if (!refusalReason.trim()) return
    const motif = refusalReason
    setShowRefuseModal(false)
    setRefusalReason("")
    void run(() => updateStatus(d.numero, "Refusé", motif), {
      type: "error",
      message: "Dossier refusé",
      detail: "Le motif a été consigné dans l'historique et notifié à l'étudiant.",
    })
  }

  const handleConfirmAttribution = () => {
    if (!selectedChambre) return
    const chambre = selectedChambre
    setShowAttribution(false)
    setSelectedChambre("")
    void run(() => assignRoom(d.numero, { numero: chambre }), {
      type: "success",
      message: "Chambre attribuée",
      detail: `Chambre ${chambre} assignée à ${d.nom}.`,
    })
  }

  const handleAddNoteSubmit = () => {
    if (!noteText.trim()) return
    const note = noteText
    setNoteText("")
    setShowNote(false)
    void run(() => addNote(d.numero, note), {
      type: "success",
      message: "Note enregistrée",
      detail: "L'observation a été ajoutée à l'historique du dossier.",
    })
  }

  const handleRecours = (statut: "Accepté" | "Rejeté") => {
    const reponse = reponseRecours
    setReponseRecours("")
    void run(() => traiterRecours(d.numero, statut, reponse), {
      type: statut === "Accepté" ? "success" : "info",
      message: `Recours ${statut.toLowerCase()}`,
      detail: statut === "Accepté" ? "Le dossier est renvoyé en examen devant la commission." : "L'étudiant a été notifié.",
    })
  }


  // Chambres pouvant encore accueillir un occupant dans le bâtiment choisi
  const batimentChoisi = selectedBatiment || batiments.find((b) => b.cite === d.cite)?.code || batiments[0]?.code || ""
  const chambresLibres = chambres.filter((c) => c.batiment === batimentChoisi && c.statut === "Disponible")

  return (
    <DcouShell title={`Dossier ${d.numero}`} subtitle={`${d.nom} · ${d.matricule} · ${d.cite}`}>
      {/* Toast Notification */}
      {notification && (
        <ActionNotification
          type={notification.type}
          message={notification.message}
          detail={notification.detail}
          onDismiss={() => setNotification(null)}
          className="mb-4"
        />
      )}

      {/* Fil d'ariane + actions d'impression & export */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/dcou/dossiers"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          Retour à la liste des dossiers
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/dcou/dossiers/${d.numero}/fiche`}
            className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-brand"
          >
            Fiche de logement
          </Link>
          <button
            onClick={() => recapitulatifPdf(d, "Bordereau d'instruction de dossier")}
            className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:border-primary/40"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Bordereau (PDF)</span>
          </button>
        </div>
      </div>

      {/* En-tête identité */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center shadow-sm">
        <AvatarInitials initials={d.initiales} photoId={d.photoId} name={d.nom} size="xl" />
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold tracking-tight">{d.nom} {d.prenom || ""}</h2>
            <StatusBadge status={d.statut} showIcon />
          </div>
          <p className="text-sm text-muted-foreground">
            Matricule : <span className="font-medium text-foreground">{d.matricule}</span> · Cité : <span className="font-medium text-foreground">{d.cite}</span> · Chambre {d.typeChambre.toLowerCase()}
          </p>
        </div>
      </section>

      {/* Barre d'actions administratives */}
      {instruit && (
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Actions administratives d&apos;instruction
          </h3>
          <span className="text-xs text-muted-foreground">Statut actuel : <strong>{d.statut}</strong></span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            onClick={handleRetenir}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3.5 transition-all hover:border-primary hover:bg-primary/5 hover:scale-[1.02]"
          >
            <UserCheck className="h-5 w-5 text-primary" strokeWidth={2} />
            <span className="text-xs font-semibold">Retenir le dossier</span>
          </button>

          <button
            onClick={() => setShowRefuseModal(true)}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3.5 transition-all hover:border-destructive hover:bg-destructive/5 hover:scale-[1.02]"
          >
            <UserX className="h-5 w-5 text-destructive" strokeWidth={2} />
            <span className="text-xs font-semibold text-destructive">Refuser</span>
          </button>

          <button
            onClick={handleEnExamen}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3.5 transition-all hover:border-primary hover:bg-primary/5 hover:scale-[1.02]"
          >
            <Eye className="h-5 w-5 text-muted-foreground" strokeWidth={2} />
            <span className="text-xs font-semibold">Mettre en examen</span>
          </button>

          <button
            onClick={() => setShowAttribution(!showAttribution)}
            className={`flex flex-col items-center gap-2 rounded-2xl border p-3.5 transition-all hover:scale-[1.02] ${
              showAttribution ? "border-primary bg-primary/10" : "border-border hover:border-primary hover:bg-primary/5"
            }`}
          >
            <BedDouble className="h-5 w-5 text-primary" strokeWidth={2} />
            <span className="text-xs font-semibold">{d.chambre ? "Changer de chambre" : "Choisir une chambre"}</span>
          </button>
        </div>

        {/* Formulaire d'attribution de chambre */}
        {showAttribution && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Attribution d&apos;une chambre à {d.nom}</p>
              <span className="text-xs text-muted-foreground">{d.cite}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium uppercase text-muted-foreground">Bâtiment</label>
                <select
                  value={batimentChoisi}
                  onChange={(e) => {
                    setSelectedBatiment(e.target.value)
                    setSelectedChambre("")
                  }}
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  {batiments.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.nom} · {b.cite} · {b.type} ({b.total - b.occupe} lits libres)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium uppercase text-muted-foreground">
                  Chambre disponible ({chambresLibres.length})
                </label>
                <select
                  value={selectedChambre}
                  onChange={(e) => setSelectedChambre(e.target.value)}
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium outline-none focus:border-primary"
                >
                  <option value="">Choisir une chambre…</option>
                  {chambresLibres.map((c) => (
                    <option key={c.numero} value={c.numero}>
                      {c.numero} · {c.bloc} · {c.capacite - c.occupee}/{c.capacite} lit(s) libre(s)
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Demande de l&apos;étudiant : chambre {d.typeChambre.toLowerCase()}, {d.cite}.
              {d.chambre ? ` L'attribution actuelle (${d.chambre.numero}) sera remplacée.` : ""}
            </p>

            <div className="flex gap-2 mt-2">
              <button
                onClick={handleConfirmAttribution}
                disabled={!selectedChambre}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                Confirmer l&apos;attribution {selectedChambre && `de la chambre ${selectedChambre}`}
              </button>
              <button
                onClick={() => setShowAttribution(false)}
                className="rounded-full border border-border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        {/* Zone de note administrative */}
        <div className="mt-4">
          <button
            onClick={() => setShowNote(!showNote)}
            className="flex w-full items-center gap-2 rounded-2xl border border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent"
          >
            <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
            <span>Ajouter une observation ou note interne</span>
            <ArrowRight className={`ml-auto h-4 w-4 transition-transform ${showNote ? "rotate-90" : ""}`} strokeWidth={1.75} />
          </button>

          {showNote && (
            <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 animate-in fade-in">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Ex: Certificat médical conforme. Attente validation du paiement des droits..."
                rows={3}
                className="resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition-colors focus:border-primary"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleAddNoteSubmit}
                  disabled={!noteText.trim()}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold ${
                    noteText.trim()
                      ? "bg-primary text-primary-foreground hover:opacity-90"
                      : "bg-primary/40 text-primary-foreground/60 cursor-not-allowed"
                  }`}
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={2} />
                  Enregistrer l&apos;observation
                </button>
                <button
                  onClick={() => {
                    setShowNote(false)
                    setNoteText("")
                  }}
                  className="rounded-full border border-border px-4 py-2.5 text-xs font-medium transition-colors hover:bg-accent"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {d.recours && (
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Recours de l&apos;étudiant
            </h3>
            <StatusBadge status={d.recours.statut} size="sm" showIcon />
          </div>
          <p className="mt-3 rounded-2xl bg-secondary p-3 text-sm">{d.recours.motif}</p>
          <p className="mt-1 text-xs text-muted-foreground">Déposé le {d.recours.date}</p>
          {d.recours.statut === "Déposé" ? (
            <div className="mt-3 flex flex-col gap-2">
              <textarea
                value={reponseRecours}
                onChange={(e) => setReponseRecours(e.target.value)}
                placeholder="Réponse motivée de la commission (obligatoire)"
                rows={2}
                className="resize-none rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-primary"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleRecours("Accepté")}
                  disabled={!reponseRecours.trim()}
                  className="flex-1 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  Accepter et renvoyer en examen
                </button>
                <button
                  onClick={() => handleRecours("Rejeté")}
                  disabled={!reponseRecours.trim()}
                  className="flex-1 rounded-full border border-destructive/30 py-2.5 text-xs font-semibold text-destructive disabled:opacity-50"
                >
                  Rejeter le recours
                </button>
              </div>
            </div>
          ) : (
            d.recours.reponse && <p className="mt-3 text-sm">Réponse : {d.recours.reponse}</p>
          )}
        </section>
      )}

      {/* Grille principale 2 colonnes */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Colonne principale */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {/* Informations */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Fiche d&apos;identité de l&apos;étudiant
            </h3>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {infos.map((info) => (
                <div key={info.label} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                    <info.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <dt className="text-xs text-muted-foreground">{info.label}</dt>
                    <dd className="truncate text-sm font-medium">{info.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          {/* Pièces justificatives avec validation interactive */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
                Contrôle des pièces justificatives ({d.pieces.length})
              </h3>
            </div>

            <ul className="flex flex-col gap-2">
              {d.pieces.map((p) => {
                return (
                  <li
                    key={p.nom}
                    className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3"
                  >
                    {p.fileId ? (
                      <a
                        href={`/api/files/${p.fileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium underline-offset-4 hover:underline"
                        title={p.fichier}
                      >
                        {p.nom}
                      </a>
                    ) : (
                      <span className="text-sm font-medium">{p.nom}</span>
                    )}
                    <div className="flex items-center gap-3">
                      <StatusBadge status={p.statut} size="sm" showIcon />
                      <div className={instruit ? "flex gap-1" : "hidden"}>
                        <button
                          onClick={() =>
                            run(() => updatePieceStatus(d.numero, p.nom, "Validé"), {
                              type: "success",
                              message: "Pièce validée",
                              detail: `Le document "${p.nom}" est maintenant validé.`,
                            })
                          }
                          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            p.statut === "Validé" ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-primary/10 text-muted-foreground"
                          }`}
                          title="Valider cette pièce"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          onClick={() =>
                            run(() => updatePieceStatus(d.numero, p.nom, "Refusé"), {
                              type: "error",
                              message: "Pièce refusée",
                              detail: `Le document "${p.nom}" a été marqué comme non recevable.`,
                            })
                          }
                          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            p.statut === "Refusé" ? "bg-destructive text-destructive-foreground border-destructive" : "border-border hover:bg-destructive/10 text-muted-foreground"
                          }`}
                          title="Refuser cette pièce"
                        >
                          <XCircle className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Historique complet du dossier */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <Clock className="h-4 w-4" strokeWidth={1.75} />
              Journal d&apos;audit & Historique ({d.historique.length})
            </h3>
            <ol className="flex flex-col gap-4">
              {d.historique.map((h, i) => (
                <li key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </div>
                    {i < d.historique.length - 1 ? <div className="my-1 w-px flex-1 bg-border" /> : null}
                  </div>
                  <div className="flex flex-1 flex-col pb-1">
                    <span className="text-sm font-semibold">{h.action}</span>
                    {h.detail && <span className="text-xs text-muted-foreground">{h.detail}</span>}
                    <span className="mt-1 text-[11px] text-muted-foreground/70">
                      {h.date} {h.heure ? `· ${h.heure}` : ""}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Colonne latérale */}
        <div className="flex flex-col gap-4">
          {/* Chambre & Hébergement */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <BedDouble className="h-4 w-4" strokeWidth={1.75} />
              Hébergement attribué
            </h3>
            {d.chambre ? (
              <div className="flex flex-col gap-3">
                <div className="rounded-2xl bg-secondary p-4 text-secondary-foreground">
                  <p className="text-2xl font-bold tracking-tight">Chambre {d.chambre.numero}</p>
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {d.chambre.cite} · {d.chambre.batiment} · {d.chambre.niveau}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Type : chambre {d.typeChambre.toLowerCase()} (2 places max)
                </p>
                <button
                  hidden={!instruit}
                  onClick={() => setShowAttribution(true)}
                  className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-full border border-border py-2 text-xs font-medium hover:bg-accent"
                >
                  Modifier la chambre attribuée
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  Aucune chambre pour le moment. Elle est attribuée automatiquement dès que le dossier est retenu.
                </p>
                <button
                  hidden={!instruit}
                  onClick={() => setShowAttribution(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 shadow-sm"
                >
                  <BedDouble className="h-4 w-4" strokeWidth={2} />
                  Attribuer une chambre maintenant
                </button>
              </div>
            )}
          </section>

          {/* Paiement & Droits */}
          <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Situation Financière
            </h3>
            <div className="flex flex-col gap-3">
              <div className="flex items-end justify-between">
                <span className="text-2xl font-bold tracking-tight">
                  {paiementPaye.toLocaleString("fr-FR")}
                </span>
                <span className="text-sm text-muted-foreground">
                  / {paiementTotal.toLocaleString("fr-FR")} FCFA
                </span>
              </div>
              <Progress value={pctPaiement} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{pctPaiement}% encaissé</span>
                <span>Échéance : {d.paiement?.echeance ?? "—"}</span>
              </div>
              {paiementPaye < paiementTotal && (
                <div className="mt-1 flex items-start gap-2 rounded-2xl bg-destructive/5 p-3 text-xs text-destructive border border-destructive/20">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <p>
                    Solde restant : {(paiementTotal - paiementPaye).toLocaleString("fr-FR")} FCFA
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modal de motif de refus */}
      <ModalDialog
        isOpen={showRefuseModal}
        onClose={() => setShowRefuseModal(false)}
        title="Motif du refus de dossier"
        subtitle={`Précisez la raison administrative du rejet pour le dossier ${d.numero}`}
        footer={
          <>
            <button
              onClick={() => setShowRefuseModal(false)}
              className="rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-accent"
            >
              Annuler
            </button>
            <button
              onClick={handleConfirmRefusal}
              disabled={!refusalReason.trim()}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-opacity ${
                refusalReason.trim()
                  ? "bg-destructive text-destructive-foreground hover:opacity-90 shadow-sm"
                  : "bg-destructive/40 text-destructive-foreground/60 cursor-not-allowed"
              }`}
            >
              Confirmer le rejet du dossier
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3 py-2">
          <label className="text-xs font-medium text-muted-foreground">Motif officiel du rejet *</label>
          <textarea
            value={refusalReason}
            onChange={(e) => setRefusalReason(e.target.value)}
            placeholder="Ex: Dossier incomplet - Absence du certificat médical légalisé ou quotas dépassés pour la filière..."
            rows={4}
            className="rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-destructive"
          />
        </div>
      </ModalDialog>
    </DcouShell>
  )
}
