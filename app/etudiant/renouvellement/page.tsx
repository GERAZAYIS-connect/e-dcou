"use client"

import { useI18n } from "@/lib/i18n/client"

import { useState } from "react"
import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { useRenouvellements, useSession } from "@/lib/client/stores"
import { EmptyState } from "@/components/shared/empty-state"
import { dateEtudiant, erreurEtudiant } from "../presentation"
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  ChevronRight,
  AlertTriangle,
  ChevronLeft,
  FileText,
  Shield,
  Loader2,
  ArrowRight,
  Info,
} from "lucide-react"

const statutStyles: Record<string, { badge: string; icon: React.ElementType; label: [string, string] }> = {
  Validé: {
    badge: "bg-primary text-primary-foreground",
    icon: CheckCircle2,
    label: ["Votre renouvellement est validé !", "Your renewal is approved!"],
  },
  "En attente": {
    badge: "bg-secondary text-secondary-foreground",
    icon: Clock,
    label: ["Demande envoyée — en attente de validation", "Application submitted — awaiting approval"],
  },
  Refusé: {
    badge: "bg-destructive/10 text-destructive",
    icon: XCircle,
    label: ["Renouvellement refusé", "Renewal rejected"],
  },
  Libéré: {
    badge: "bg-secondary text-secondary-foreground",
    icon: Building2,
    label: ["Chambre libérée", "Room vacated"],
  },
  "Non répondu": {
    badge: "bg-destructive/10 text-destructive",
    icon: AlertTriangle,
    label: ["Action requise : confirmez votre renouvellement", "Action required: confirm your renewal"],
  },
}

type EtapeForm = "apercu" | "formulaire" | "traitement" | "succes"

export default function EtudiantRenouvellementPage() {
  const { t, s, locale, intl } = useI18n()
  const { user } = useSession()
  const { mien, periode, dateLimite, loaded, confirmer } = useRenouvellements()

  const [etapeForm, setEtapeForm] = useState<EtapeForm>("apercu")
  const [checkReinscription, setCheckReinscription] = useState(false)
  const [checkSolde, setCheckSolde] = useState(false)
  const [checkInfos, setCheckInfos] = useState(false)
  const [chambreInchangee, setChambreInchangee] = useState<boolean | null>(null)
  const [resultat, setResultat] = useState<"Validé" | "En attente" | null>(null)
  const [erreur, setErreur] = useState("")

  if (!mien) {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={t("Renouvellement", "Renewal")} />
        <main className="mx-auto w-full max-w-3xl lg:px-8 px-4 py-8">
          {loaded ? (
            <EmptyState
              icon={RefreshCw}
              title={t("Renouvellement non disponible", "Renewal unavailable")}
              description={t("Le renouvellement est réservé aux résidents disposant d'une chambre attribuée.", "Only residents who have been assigned a room can renew.")}
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">{t("Chargement…", "Loading…")}</p>
          )}
        </main>
      </div>
    )
  }

  const student = {
    prenom: user?.prenom ?? "",
    nom: user?.nom ?? mien.nom,
    matricule: mien.matricule,
    niveau: user?.niveau ?? "",
  }
  const r = { ...mien, prochainePeriode: periode, dateLimit: dateLimite }
  const config = statutStyles[r.statut]
  const Icon = config.icon

  const canSubmit = checkReinscription && checkSolde && checkInfos && chambreInchangee !== null

  const handleConfirmer = async () => {
    if (!canSubmit) return
    setEtapeForm("traitement")
    setErreur("")
    try {
      const reponse = await confirmer({ reinscrit: checkReinscription, chambreInchangee: chambreInchangee! })
      setResultat(reponse.statut)
      setEtapeForm("succes")
    } catch (e) {
      setErreur(erreurEtudiant(e, t))
      setEtapeForm("formulaire")
    }
  }

  /* ── Écran succès ── */
  if (etapeForm === "succes") {
    const valide = resultat === "Validé"
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={valide ? t("Renouvellement validé", "Renewal approved") : t("Demande envoyée", "Application submitted")} />
        <main className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-12 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary shadow-lg">
            <RefreshCw className="h-12 w-12 text-primary-foreground" strokeWidth={1.75} />
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              {valide ? t("Renouvellement validé !", "Renewal approved!") : t("Demande de renouvellement envoyée", "Renewal application submitted")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {valide
                ? t(`Votre chambre ${r.chambre} est reconduite pour ${r.prochainePeriode}.`, `Your allocation for room ${r.chambre} has been renewed for ${r.prochainePeriode}.`)
                : t(`Votre demande pour ${r.prochainePeriode} a été enregistrée. Elle sera examinée par la DCOU.`, `Your application for ${r.prochainePeriode} has been submitted. The DCOU will review it.`)}
            </p>
          </div>

          <div className="w-full rounded-3xl border border-border bg-card p-5 text-left">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Récapitulatif", "Summary")}
            </p>
            <Separator className="my-3" />
            <div className="flex flex-col gap-3">
              {[
                [t("Étudiant", "Student"), `${student.prenom} ${student.nom}`],
                [t("Chambre", "Room"), r.chambre],
                [t("Cité", "University residence"), r.cite],
                [t("Période", "Period"), r.prochainePeriode],
                [t("Statut", "Status"), s(resultat ?? r.statut)],
              ].map(([label, val]) => (
                <div key={label} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-medium">{val}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/5 p-4 text-left">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} />
            <p className="text-xs text-muted-foreground">
              {valide
                ? t("Une notification SMS et email vous confirme la reconduction de votre chambre.", "You'll receive confirmation by text message and email that your room has been renewed.")
                : t("Une notification SMS et email vous sera envoyée dès la décision de la DCOU. Si votre dossier est complet et votre solde nul, la validation est automatique sous 48 h.", "You'll receive a text message and email when the DCOU makes a decision. If your application is complete and you owe no rent, it will be approved automatically within 48 hours.")}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3">
            <Link
              href="/etudiant/dossier"
              className="flex w-full items-center justify-center gap-2 rounded-full border border-border bg-secondary py-3 text-sm font-medium transition-colors hover:bg-accent"
            >
              {t("Voir mon dossier", "View my application")}
            </Link>
            <Link
              href="/etudiant"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              {t("Retour à mon espace", "Back to the student area")}
              <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </Link>
          </div>
        </main>
      </div>
    )
  }

  /* ── Écran traitement ── */
  if (etapeForm === "traitement") {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={t("Validation en cours", "Checking eligibility")} />
        <main className="mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-20 text-center">
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-4 border-primary/20">
            <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-primary" />
            <Shield className="h-10 w-10 text-primary" strokeWidth={1.5} />
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold tracking-tight">{t("Vérification automatique", "Automatic checks")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("La plateforme vérifie votre réinscription UY1 et votre solde de loyer…", "Checking your UY1 re-enrolment and rent balance…")}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
            {t("Connexion avec les systèmes DCOU…", "Connecting to DCOU systems…")}
          </div>
        </main>
      </div>
    )
  }

  /* ── Formulaire de confirmation ── */
  if (etapeForm === "formulaire") {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={t("Confirmer le renouvellement", "Confirm renewal")} />
        <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
          <button
            onClick={() => setEtapeForm("apercu")}
            className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
            {t("Retour", "Back")}
          </button>

          {/* Informations pré-remplies */}
          <section className="rounded-3xl bg-primary p-5 text-primary-foreground">
            <span className="text-xs font-medium uppercase tracking-wider opacity-70">
              {t("Données pré-remplies · ", "Pre-filled details · ")}{r.prochainePeriode}
            </span>
            <p className="mt-3 text-xl font-semibold tracking-tight">
              {student.prenom} {student.nom}
            </p>
            <p className="mt-0.5 text-sm opacity-70">{student.matricule} · {student.niveau}</p>
            <Separator className="my-3 bg-primary-foreground/20" />
            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between">
                <span className="opacity-60">{t("Chambre actuelle", "Current room")}</span>
                <span className="font-medium">{r.chambre}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-60">{t("Cité", "University residence")}</span>
                <span className="font-medium">{r.cite}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-60">{t("Période", "Period")}</span>
                <span className="font-medium">{r.prochainePeriode}</span>
              </div>
            </div>
          </section>

          {/* Préférence chambre */}
          <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Souhait pour ", "Preference for ")}{r.prochainePeriode}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("Voulez-vous conserver la même chambre (", "Would you like to keep the same room (")}{r.chambre}) ?
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                id="btn-meme-chambre"
                onClick={() => setChambreInchangee(true)}
                className={`flex items-center justify-center gap-2 rounded-2xl border py-3 text-sm font-medium transition-all ${
                  chambreInchangee === true
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:bg-accent"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                {t("Oui, conserver", "Yes, keep it")}
              </button>
              <button
                id="btn-autre-chambre"
                onClick={() => setChambreInchangee(false)}
                className={`flex items-center justify-center gap-2 rounded-2xl border py-3 text-sm font-medium transition-all ${
                  chambreInchangee === false
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:bg-accent"
                }`}
              >
                <RefreshCw className="h-4 w-4" strokeWidth={2} />
                {t("Autre chambre", "Different room")}
              </button>
            </div>
          </section>

          {/* Checklist de conformité */}
          <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Déclarations de conformité", "Eligibility declarations")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("Cochez les cases pour attester de votre situation :", "Tick the boxes to confirm:")}
            </p>
            <div className="flex flex-col gap-3">
              {[
                {
                  id: "reinscription",
                  label: t("Je suis réinscrit(e) à l'Université de Yaoundé I pour {période}.", "I have re-enrolled at the University of Yaoundé I for {période}."),
                  checked: checkReinscription,
                  setter: setCheckReinscription,
                },
                {
                  id: "solde",
                  label: t("Je n'ai aucune dette de loyer en cours auprès de la DCOU.", "I have no outstanding rent owed to the DCOU."),
                  checked: checkSolde,
                  setter: setCheckSolde,
                },
                {
                  id: "infos",
                  label:
                    t("Les informations pré-remplies ci-dessus sont exactes et à jour.", "The pre-filled details above are accurate and up to date."),
                  checked: checkInfos,
                  setter: setCheckInfos,
                },
              ].map((item) => (
                <label
                  key={item.id}
                  id={`check-${item.id}`}
                  className="flex cursor-pointer items-start gap-3"
                >
                  <div
                    onClick={() => item.setter(!item.checked)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all ${
                      item.checked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card"
                    }`}
                  >
                    {item.checked && (
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={3} />
                    )}
                  </div>
                  <span
                    onClick={() => item.setter(!item.checked)}
                    className="text-sm text-muted-foreground leading-relaxed"
                  >
                    {item.label.replace("{période}", r.prochainePeriode)}
                  </span>
                </label>
              ))}
            </div>
          </section>

          {/* Avertissement */}
          {!r.reinscrit || r.detteLoyer ? (
            <div className="flex items-start gap-3 rounded-2xl bg-destructive/10 p-4">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" strokeWidth={2} />
              <div className="flex flex-col gap-1">
                {r.detteLoyer && (
                  <p className="text-xs text-destructive">
                    {t("⚠️ Un solde de loyer est en attente de règlement. Régularisez avant de soumettre.", "⚠️ You have an outstanding rent balance. Pay it before submitting.")}
                  </p>
                )}
                {!r.reinscrit && (
                  <p className="text-xs text-destructive">
                    {t("⚠️ Votre réinscription UY1 n'est pas encore confirmée dans le système.", "⚠️ Your UY1 re-enrolment has not yet been confirmed.")}
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {erreur && <p className="text-sm text-destructive">{erreur}</p>}

          {/* CTA */}
          <button
            id="btn-soumettre-renouvellement"
            onClick={handleConfirmer}
            disabled={!canSubmit}
            className={`flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold transition-all ${
              canSubmit
                ? "bg-primary text-primary-foreground hover:opacity-90"
                : "cursor-not-allowed bg-secondary text-muted-foreground"
            }`}
          >
            <RefreshCw className="h-4 w-4" strokeWidth={2} />
            {canSubmit ? t("Confirmer mon renouvellement", "Confirm my renewal") : t("Complétez toutes les cases", "Tick all the boxes")}
          </button>
        </main>
      </div>
    )
  }

  /* ── Aperçu initial ── */
  const etapesProcessus = [
    { label: t("Notification envoyée", "Notification sent"), done: true, date: t("01 oct.", "1 Oct") },
    { label: t("Formulaire complété", "Form completed"), done: false, date: "—" },
    { label: t("Validation automatique", "Automatic approval"), done: false, date: "—" },
    { label: t("Confirmation définitive", "Final confirmation"), done: false, date: "—" },
  ]

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Renouvellement", "Renewal")} />

      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
        <Link
          href="/etudiant"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          {t("Espace étudiant", "Student area")}
        </Link>

        {/* Carte statut */}
        <section className="rounded-3xl bg-primary p-5 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider opacity-70">
              {t("Renouvellement ", "Renewal ")}{r.prochainePeriode}
            </span>
            <Badge className="border-0 bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/15">
              {s(r.statut)}
            </Badge>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Icon className="h-8 w-8 opacity-90" strokeWidth={1.5} />
            <p className="text-lg font-semibold leading-snug">{t(...config.label)}</p>
          </div>
          <p className="mt-3 text-sm opacity-70">{t("Échéance : ", "Deadline: ")}{dateEtudiant(r.dateLimit, locale, intl)}</p>
        </section>

        {/* Chambre actuelle */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Chambre à renouveler", "Room to renew")}
            </h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{r.chambre}</p>
          <p className="mt-1 text-sm text-muted-foreground">{r.cite}</p>
          <Separator className="my-4" />
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("Dette de loyer", "Rent arrears")}</span>
              <span className={`font-medium ${r.detteLoyer ? "text-destructive" : ""}`}>
                {r.detteLoyer ? t("Oui — solde à régulariser", "Yes — outstanding balance") : t("Aucune", "None")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("Réinscription UY1", "UY1 re-enrolment")}</span>
              <span className={`font-medium ${!r.reinscrit ? "text-destructive" : ""}`}>
                {r.reinscrit ? t("Confirmée", "Confirmed") : t("Non confirmée", "Not confirmed")}
              </span>
            </div>
          </div>
        </section>

        {/* Suivi étapes */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Étapes du renouvellement", "Renewal steps")}
          </h2>
          <ol className="mt-4 flex flex-col">
            {etapesProcessus.map((e, i) => {
              const isLast = i === etapesProcessus.length - 1
              return (
                <li key={e.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        e.done
                          ? "bg-primary text-primary-foreground"
                          : "border border-dashed border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {e.done ? (
                        <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
                      ) : (
                        <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                      )}
                    </span>
                    {!isLast && (
                      <span className={`my-1 w-px flex-1 ${e.done ? "bg-primary" : "bg-border"}`} />
                    )}
                  </div>
                  <div className={`flex flex-1 items-center justify-between ${isLast ? "" : "pb-4"}`}>
                    <span
                      className={`text-sm ${
                        e.done ? "font-medium text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {e.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{e.date}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* Document requis */}
        <section className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">{t("Documents pré-remplis", "Pre-filled documents")}</p>
            <p className="text-xs text-muted-foreground">
              {t("Vos informations personnelles sont déjà connues de la plateforme. Aucun document supplémentaire n'est requis pour le renouvellement si votre dossier est à jour.", "We already have your personal details. You don't need additional documents to renew if your application is up to date.")}
            </p>
          </div>
        </section>

        {/* Action principale */}
        {r.statut === "Non répondu" && (
          <button
            id="btn-commencer-renouvellement"
            onClick={() => setEtapeForm("formulaire")}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={2} />
            {t("Commencer le renouvellement", "Start renewal")}
            <ChevronRight className="h-4 w-4" strokeWidth={2} />
          </button>
        )}

        <Link
          href="/etudiant"
          className="flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
        >
          {t("Retour à mon espace", "Back to the student area")}
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </main>
    </div>
  )
}

