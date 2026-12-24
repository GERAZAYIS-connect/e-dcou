"use client"

import { useI18n } from "@/lib/i18n/client"

import { useState } from "react"
import Link from "next/link"
import { recapitulatifPdf } from "@/lib/client/pdf"
import { MobileTopBar } from "@/components/mobile-frame"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { useDossiersStore } from "@/lib/dossier-store"
import { StatusBadge } from "@/components/shared/status-badge"
import { TimelineTracker } from "@/components/shared/timeline-tracker"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { FileUploader } from "@/components/shared/file-uploader"
import { EmptyState } from "@/components/shared/empty-state"
import { uploadFile } from "@/lib/client/api"
import { dateEtudiant, erreurEtudiant, evenementEtudiant, libelleEtudiant } from "../presentation"
import {
  FileText,
  DoorClosed,
  MapPin,
  ChevronLeft,
  Phone,
  Mail,
  GraduationCap,
  Cake,
  CalendarDays,
  Download,
  Upload,
  CreditCard,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Plus,
} from "lucide-react"

const etapes = ["Soumis", "En examen", "Retenu", "Attribué"] as const

export default function DossierDetailEtudiantPage() {
  const { t, s, locale, intl } = useI18n()
  const date = (value?: string) => dateEtudiant(value, locale, intl)
  const { dossiers, isLoaded, addPiece } = useDossiersStore()
  const [modalUploadOpen, setModalUploadOpen] = useState(false)
  const [newDocLabel, setNewDocLabel] = useState("")
  const [fichier, setFichier] = useState<File | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState("")

  const d = dossiers[0] ?? null

  if (!d) {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={t("Mon dossier", "My application")} />
        <main className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-8">
          {isLoaded ? (
            <EmptyState
              icon={FileText}
              title={t("Aucun dossier", "No application")}
              description={t("Vous n'avez pas encore déposé de demande de logement.", "You haven't applied for housing yet.")}
              action={
                <Link
                  href="/etudiant/demande"
                  className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
                >
                  {t("Déposer une demande", "Apply for housing")}
                </Link>
              }
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">{t("Chargement du dossier…", "Loading application…")}</p>
          )}
        </main>
      </div>
    )
  }

  const numeroDossier = d.numero
  const statutDossier = d.statut
  const dateDepot = date(d.date)
  const pieces = d.pieces
  const historique = d.historique
  const chambre = d.chambre
  const paiement = d.paiement ?? { total: 0, paye: 0, echeance: "—" }
  const rang = etapes.indexOf(d.statut as (typeof etapes)[number])
  const nomDocument = locale === "en" && !pieces.some((p) => p.nom === newDocLabel)
    ? pieces.find((p) => p.statut === "Refusé" && s(p.nom) === newDocLabel.trim())?.nom ?? newDocLabel
    : newDocLabel
  const photoIdentite = nomDocument.trim().toLocaleLowerCase("fr") === "02 photos 4×4"

  const fmt = (n: number) => n.toLocaleString(t("fr-FR", intl))
  const pctPaiement = paiement.total > 0 ? Math.round((paiement.paye / paiement.total) * 100) : 0


  const handleConfirmAddPiece = async () => {
    if (!newDocLabel || !fichier) return
    setEnvoi(true)
    setErreur("")
    try {
      const f = await uploadFile(fichier, photoIdentite ? { usage: "photo-identite" } : undefined)
      await addPiece(d.numero, { nom: nomDocument, statut: "En attente", fichier: f.nom, fileId: f.id })
      setModalUploadOpen(false)
      setNewDocLabel("")
      setFichier(null)
    } catch (e) {
      setErreur(erreurEtudiant(e, t))
    }
    setEnvoi(false)
  }

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Mon dossier", "My application")} />

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:px-8 lg:py-8">
        {/* Navigation retour */}
        <Link
          href="/etudiant"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground lg:col-span-2"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          {t("Espace étudiant", "Student area")}
        </Link>

        <Link
          href="/etudiant/fiche"
          className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium transition-colors hover:border-brand lg:col-span-2"
        >
          {t("Ma fiche de logement (PDF à signer)", "My housing form (PDF to sign)")}
          <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground">{t("Ouvrir", "Open")}</span>
        </Link>

        {/* Carte dossier principale */}
        <section className="rounded-3xl bg-primary p-5 text-primary-foreground shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider opacity-70">
              {t("Dossier de logement UY1", "UY1 housing application")}
            </span>
            <StatusBadge status={statutDossier} showIcon />
          </div>
          <p className="mt-3 font-mono text-xl font-bold tracking-tight">{numeroDossier}</p>
          <p className="mt-1 text-xs opacity-70">{t("Déposé le ", "Submitted on ")}{dateDepot}</p>

          <div className="mt-4 flex items-center gap-2">
            <button
              onClick={() => recapitulatifPdf(d, undefined, locale)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary-foreground/15 py-2.5 text-xs font-medium transition-colors hover:bg-primary-foreground/25"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={2} />
              {t("Télécharger le récapitulatif (PDF)", "Download the summary (PDF)")}
            </button>
          </div>
        </section>

        {/* Suivi en temps réel */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            {t("Suivi des étapes d'instruction", "Application progress")}
          </h2>
          {d.statut === "Refusé" ? (
            <div className="flex flex-col gap-3 text-sm text-muted-foreground">
              <p>{t("Dossier refusé. Le motif figure dans l'historique ci-dessous.", "Application rejected. See the history below for the reason.")}</p>
              {d.recours ? (
                <p>
                  {t("Recours : ", "Appeal: ")}<span className="font-medium text-foreground">{s(d.recours.statut)}</span>
                  {d.recours.reponse ? ` — ${d.recours.reponse}` : ""}
                </p>
              ) : (
                <Link
                  href="/etudiant/recours"
                  className="flex items-center justify-center rounded-full border border-border bg-secondary py-2.5 font-medium text-foreground transition-colors hover:bg-accent"
                >
                  {t("Déposer un recours", "Submit an appeal")}
                </Link>
              )}
            </div>
          ) : (
            <TimelineTracker steps={etapes.map((label, i) => ({ label: s(label), done: i <= rang, current: i === rang + 1 }))} />
          )}
        </section>

        {/* Informations personnelles */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Informations de l'étudiant", "Student information")}
          </h2>
          <div className="flex flex-col gap-3">
            {[
              {
                icon: GraduationCap,
                label: t("Filière / Niveau", "Programme / year of study"),
                value: `${d.faculte ?? "—"} · ${libelleEtudiant(d.niveau ?? "—", t, s)}`,
              },
              { icon: CalendarDays, label: t("Année académique", "Academic year"), value: d.anneeAcademique ?? "—" },
              {
                icon: Phone,
                label: t("Téléphone", "Phone"),
                value: d.telephone ?? "—",
              },
              {
                icon: Mail,
                label: "Email",
                value: d.email ?? "—",
              },
              {
                icon: Cake,
                label: t("Date de naissance", "Date of birth"),
                value: date(d.dateNaissance),
              },
            ].map((info) => (
              <div key={info.label} className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <info.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="text-xs text-muted-foreground">{info.label}</span>
                  <span className="truncate text-sm font-medium">{info.value}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Chambre attribuée / Hébergement */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <DoorClosed className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Hébergement", "Housing")}
            </h2>
          </div>
          {chambre ? (
            <>
              <div className="mt-3 rounded-2xl bg-secondary p-4">
                <p className="text-2xl font-semibold tracking-tight">{chambre.numero}</p>
                <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {chambre.cite}{t(" · Bâtiment ", " · Building ")}{chambre.batiment} · {chambre.niveau}
                  </span>
                </div>
              </div>
              <div className="mt-3 flex justify-between text-sm">
                <span className="text-muted-foreground">{t("Type de chambre", "Room type")}</span>
                <span className="font-medium">{s(d.typeChambre)}</span>
              </div>
            </>
          ) : (
            <div className="mt-3 rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              {t("Aucune chambre attribuée pour l'instant. Le dossier est en cours d'examen par la commission.", "No room has been assigned yet. The housing committee is reviewing your application.")}
            </div>
          )}
        </section>

        {/* Paiement */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Paiement des frais", "Housing payments")}
            </h2>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tracking-tight">
              {fmt(paiement.paye)}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {fmt(paiement.total)} FCFA
              </span>
            </span>
          </div>
          <Progress value={pctPaiement} className="mt-3 h-2" />
          <p className="mt-2 text-xs text-muted-foreground">
            {t("Reste ", "Balance: ")}{fmt(paiement.total - paiement.paye)}{t(" FCFA · échéance ", " FCFA · due ")}{date(paiement.echeance)}
          </p>

          {chambre && paiement.paye < paiement.total && (
            <Link
              href="/etudiant/paiement"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 shadow-sm"
            >
              {t("Régler le solde", "Pay the balance")}
            </Link>
          )}
        </section>

        {/* Pièces justificatives */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Pièces justificatives (", "Supporting documents (")}{pieces.length})
              </h2>
            </div>
          </div>

          <ul className="mt-3 flex flex-col gap-2">
            {pieces.map((p) => (
              <li
                key={p.nom}
                className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                  <span className="text-xs sm:text-sm font-medium">{s(p.nom)}</span>
                </div>
                <StatusBadge status={p.statut} size="sm" showIcon />
              </li>
            ))}
          </ul>

          <button
            onClick={() => setModalUploadOpen(true)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-border py-2.5 text-sm font-medium transition-colors hover:bg-accent"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t("Ajouter un document complémentaire", "Add a supporting document")}
          </button>
        </section>

        {/* Historique complet */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Historique complet des actions", "Full application history")}
          </h2>
          <ol className="flex flex-col gap-4">
            {historique.map((h, i) => (
              <li key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </div>
                  {i < historique.length - 1 ? <div className="my-1 w-px flex-1 bg-border" /> : null}
                </div>
                <div className="flex flex-1 flex-col pb-1">
                  <span className="text-sm font-medium">{evenementEtudiant(h.action, t, s)}</span>
                  {h.detail && <span className="text-xs text-muted-foreground">{libelleEtudiant(h.detail, t, s)}</span>}
                  <span className="mt-0.5 text-[10px] text-muted-foreground/60">
                    {date(h.date)} {h.heure ? `· ${h.heure}` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      {/* Modal d'ajout de document */}
      <ModalDialog
        isOpen={modalUploadOpen}
        onClose={() => setModalUploadOpen(false)}
        title={t("Ajouter un document", "Add a document")}
        subtitle={t("Téléversez un justificatif ou une pièce complémentaire pour votre dossier", "Upload supporting evidence or another document for your application")}
        footer={
          <>
            <button
              onClick={() => setModalUploadOpen(false)}
              className="rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-accent"
            >
              {t("Annuler", "Cancel")}
            </button>
            <button
              onClick={handleConfirmAddPiece}
              disabled={!newDocLabel || !fichier || envoi}
              className={`rounded-full px-5 py-2 text-xs font-medium transition-opacity ${
                newDocLabel && fichier && !envoi
                  ? "bg-primary text-primary-foreground hover:opacity-90"
                  : "bg-primary/40 text-primary-foreground/60 cursor-not-allowed"
              }`}
            >
              {envoi ? t("Envoi en cours…", "Uploading…") : t("Enregistrer la pièce", "Save document")}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="type-document" className="text-xs font-medium text-muted-foreground">{t("Type ou titre du document *", "Document type or title *")}</label>
            <input
              id="type-document"
              type="text"
              placeholder={t("Ex: Certificat médical récent, Attestation d'honneur...", "E.g. Recent medical certificate, signed declaration…")}
              value={newDocLabel}
              onChange={(e) => setNewDocLabel(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <FileUploader
            id="comp-doc"
            label={t("Fichier numérique", "File")}
            description={photoIdentite ? t("Photo carrée sur fond clair, 473 × 473 px minimum.", "Square photo on a light background, at least 473 × 473 px.") : t("PDF, JPG ou PNG. Pour remplacer une pièce refusée, reprenez exactement son intitulé.", "PDF, JPG or PNG. To replace a rejected document, enter its exact title.")}
            accept={photoIdentite ? "JPG, PNG" : "PDF, JPG, PNG"}
            camera={photoIdentite ? "photo-identite" : "document"}
            fileName={fichier?.name}
            onUpload={setFichier}
            onRemove={() => setFichier(null)}
          />
          {erreur && <p className="text-xs text-destructive">{erreur}</p>}
        </div>
      </ModalDialog>
    </div>
  )
}
