"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { usePaymentStore, type PaymentMethod, type TransactionRecord } from "@/lib/payment-store"
import { errorMessage } from "@/lib/client/api"
import { useSession } from "@/lib/client/stores"
import { ReceiptCard } from "@/components/shared/receipt-card"
import {
  ChevronLeft,
  ChevronRight,
  Smartphone,
  CreditCard,
  Building2,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Receipt,
  Copy,
  Download,
  AlertCircle,
  DoorClosed,
  MapPin,
  ArrowRight,
  Printer,
  Sparkles,
  Lock,
  X,
  Check,
} from "lucide-react"

type Etape = "choix" | "saisie" | "ussd_prompt" | "attente" | "succes"

const moyensPaiement = [
  {
    id: "mtn" as PaymentMethod,
    label: "MTN Mobile Money",
    description: "Paiement instantané via votre compte MoMo",
    bgColor: "bg-yellow-400 text-black",
    emoji: "🟡",
    prefix: "67, 68, 65",
  },
  {
    id: "orange" as PaymentMethod,
    label: "Orange Money",
    description: "Paiement instantané via Orange Money",
    bgColor: "bg-orange-500 text-white",
    emoji: "🟠",
    prefix: "69, 65 Orange",
  },
  {
    id: "banque" as PaymentMethod,
    label: "Virement bancaire",
    description: "Déclaration d'un versement au guichet, validée par l'agent comptable",
    bgColor: "bg-secondary text-foreground",
    emoji: "🏦",
    prefix: "Guichet",
  },
]

export default function PaiementPage() {
  const { user } = useSession()
  const { studentProfile, isLoaded, processPayment } = usePaymentStore()
  const fmt = (n: number) => n.toLocaleString("fr-FR")

  const [etape, setEtape] = useState<Etape>("choix")
  const [moyen, setMoyen] = useState<PaymentMethod>("mtn")
  const [telephone, setTelephone] = useState("")
  const [montant, setMontant] = useState("")
  const [error, setError] = useState("")
  const [lastTxn, setLastTxn] = useState<TransactionRecord | null>(null)

  // Pré-remplissage une fois le compte et le solde connus.
  useEffect(() => {
    if (!user?.telephone) return
    const numero = user.telephone.replace(/\D/g, "").replace(/^237/, "")
    setTelephone((t) => t || numero)
    // Le moyen proposé par défaut suit l'opérateur du numéro (69x et 655–659 : Orange).
    if (/^6(9|5[5-9])/.test(numero)) setMoyen("orange")
  }, [user])
  useEffect(() => {
    if (isLoaded) setMontant((m) => m || String(studentProfile.soldeRestant))
  }, [isLoaded, studentProfile.soldeRestant])

  const handleValidateForm = () => {
    if (moyen !== "banque" && telephone.replace(/\D/g, "").length !== 9) {
      setError("Veuillez entrer un numéro de téléphone valide (9 chiffres).")
      return
    }
    const montantNum = parseInt(montant)
    if (isNaN(montantNum) || montantNum < 1000) {
      setError("Le montant minimum de paiement est de 1 000 FCFA.")
      return
    }
    if (montantNum > studentProfile.soldeRestant) {
      setError(`Le montant ne peut pas dépasser le solde restant (${fmt(studentProfile.soldeRestant)} FCFA).`)
      return
    }
    setError("")
    setEtape("ussd_prompt")
  }

  const handleConfirmUssd = async () => {
    setError("")
    setEtape("attente")
    try {
      const txn = await processPayment({
        moyenId: moyen,
        telephone: moyen === "banque" ? "" : telephone,
        montant: parseInt(montant),
      })
      setLastTxn(txn)
      setEtape("succes")
    } catch (e) {
      setError(errorMessage(e))
      setEtape("saisie")
    }
  }

  if (isLoaded && (!studentProfile.dossierNumero || studentProfile.soldeRestant === 0) && etape !== "succes") {
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title="Paiement des Frais de Logement" />
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-3 px-4 py-12 text-center lg:px-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
            <CreditCard className="h-7 w-7" strokeWidth={1.5} />
          </div>
          <h2 className="text-base font-semibold tracking-tight">
            {studentProfile.dossierNumero ? "Loyer intégralement réglé" : "Aucun paiement attendu"}
          </h2>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            {studentProfile.dossierNumero
              ? `Votre chambre ${studentProfile.chambreNumero} est soldée pour cette année académique.`
              : "Le paiement s'ouvre une fois qu'une chambre vous a été attribuée."}
          </p>
          <Link href="/etudiant" className="mt-2 rounded-full border border-border px-5 py-2.5 text-sm font-medium hover:bg-accent">
            Retour à l&apos;espace étudiant
          </Link>
        </div>
      </div>
    )
  }

  /* ── Écran de succès ── */
  if (etape === "succes" && lastTxn) {
    const confirme = lastTxn.statut === "Confirmé"
    return (
      <div className="min-h-dvh bg-background pb-12">
        <MobileTopBar title={confirme ? "Paiement confirmé" : "Déclaration enregistrée"} />

        <div className="mx-auto w-full max-w-3xl px-4 pt-4 lg:px-8 flex flex-col gap-4">
          {/* Header de félicitation */}
          <div className="flex flex-col items-center text-center p-4 rounded-3xl bg-brand/10 border border-brand/20">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-lg shadow-brand/30 mb-2.5 animate-in zoom-in-95">
              <CheckCircle2 className="h-8 w-8" strokeWidth={2.5} />
            </div>
            <h2 className="text-lg font-bold text-foreground">
              {lastTxn.statut === "Confirmé" ? "Paiement confirmé" : "Déclaration enregistrée"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {lastTxn.statut === "Confirmé"
                ? "Votre transaction a été enregistrée auprès de la DCOU UY1."
                : "Votre versement sera crédité après validation par l'agent comptable de la DCOU."}
            </p>
          </div>

          {/* Reçu Numérique Officiel */}
          <ReceiptCard
            reference={lastTxn.recuNumero}
            title={lastTxn.statut === "Confirmé" ? "Reçu Numérique Officiel" : "Récépissé de déclaration"}
            date={`${lastTxn.date} à ${lastTxn.heure}`}
            rows={[
              { label: "Transaction", value: lastTxn.ref },
              { label: "Bénéficiaire", value: lastTxn.nom, highlight: true },
              { label: "Matricule", value: lastTxn.matricule },
              { label: "Moyen de paiement", value: lastTxn.moyen },
              { label: "Chambre", value: `${lastTxn.chambre ?? "—"} · ${studentProfile.chambreCite}` },
              { label: "Date", value: `${lastTxn.date} à ${lastTxn.heure}` },
              { label: "Code de validation", value: lastTxn.codeValidation },
            ]}
            totalAmount={lastTxn.montant}
            remainingAmount={studentProfile.soldeRestant}
          />

          {/* Récapitulatif du Solde restant */}
          <div className="rounded-3xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-muted-foreground">État du compte loyer</span>
              <Badge className="bg-primary/10 text-primary border-0 font-semibold">
                {studentProfile.soldeRestant === 0 ? "Soldé à 100%" : "Solde partiel"}
              </Badge>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-muted-foreground">Reste à payer :</span>
              <span className="text-lg font-bold text-foreground">
                {fmt(studentProfile.soldeRestant)} FCFA
              </span>
            </div>
            <Progress
              value={Math.round((studentProfile.montantPaye / studentProfile.montantTotal) * 100)}
              className="h-2 mt-2"
            />
          </div>

          {/* Boutons d'actions */}
          <div className="flex flex-col gap-2 pt-2">

            <Link
              href="/etudiant"
              className="flex items-center justify-center gap-2 w-full rounded-2xl border border-border bg-secondary py-3 text-sm font-medium text-foreground hover:bg-secondary/80 transition-colors"
            >
              Retour au tableau de bord
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Paiement des Frais de Logement" />

      <div className="mx-auto w-full max-w-3xl px-4 pt-4 lg:px-8 flex flex-col gap-4">
        {/* Carte Solde & Information Chambre */}
        <div className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Logement Universitaire</span>
            <Badge className="bg-primary/10 text-primary border-0 font-semibold">
              Chambre {studentProfile.chambreNumero}
            </Badge>
          </div>

          <div className="my-3 flex items-baseline justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Solde restant à régler</p>
              <p className="text-2xl font-extrabold tracking-tight text-foreground mt-0.5">
                {fmt(studentProfile.soldeRestant)} <span className="text-sm font-medium text-muted-foreground">FCFA</span>
              </p>
            </div>
            <span className="text-xs text-muted-foreground">Échéance : {studentProfile.echeance}</span>
          </div>

          <div className="space-y-1 border-t border-border/60 pt-2 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Montant total annuel</span>
              <span className="font-medium text-foreground">{fmt(studentProfile.montantTotal)} FCFA</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Déjà versé</span>
              <span className="font-medium text-brand">{fmt(studentProfile.montantPaye)} FCFA</span>
            </div>
          </div>
        </div>

        {/* Étape 1 : Choix du moyen de paiement */}
        <div className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            1. Choisissez votre moyen de paiement
          </h3>

          <div className="flex flex-col gap-2.5">
            {moyensPaiement.map((m) => {
              const isSelected = moyen === m.id
              return (
                <button
                  key={m.id}
                  onClick={() => setMoyen(m.id)}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all text-left ${
                    isSelected
                      ? "border-primary bg-primary/5 shadow-xs"
                      : "border-border bg-secondary/30 hover:border-border/80"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{m.emoji}</span>
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-foreground">{m.label}</span>
                      <span className="text-xs text-muted-foreground">{m.description}</span>
                    </div>
                  </div>
                  <div className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                    isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
                  }`}>
                    {isSelected && <Check className="h-3 w-3 strokeWidth={3}" />}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Étape 2 : Saisie des coordonnées et montant */}
        <div className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            2. Coordonnées & Montant à verser
          </h3>

          <div className="space-y-3">
            {/* Numéro de téléphone — inutile pour un versement déclaré au guichet */}
            {moyen !== "banque" ? (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Numéro de téléphone {moyen === "mtn" ? "MTN MoMo" : "Orange Money"}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                    +237
                  </span>
                  <input
                    type="tel"
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder="6XX XX XX XX"
                    className="w-full rounded-xl border border-border bg-background pl-12 pr-3 py-2.5 text-sm font-medium outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
                Aucun numéro n&apos;est requis pour un virement bancaire : déclarez le versement effectué au guichet, l&apos;agent comptable le validera.
              </p>
            )}

            {/* Montant */}
            <div>
              <div className="flex justify-between text-xs font-medium text-muted-foreground mb-1">
                <span>Montant à régler (FCFA)</span>
                <button
                  type="button"
                  onClick={() => setMontant(studentProfile.soldeRestant.toString())}
                  className="text-primary hover:underline"
                >
                  Payer la totalité ({fmt(studentProfile.soldeRestant)} F)
                </button>
              </div>
              <input
                type="number"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                min="1000"
                step="1000"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-destructive/10 border border-destructive/20 p-2.5 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <button
            onClick={handleValidateForm}
            className="mt-4 flex items-center justify-center gap-2 w-full rounded-2xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:opacity-90 shadow-sm transition-opacity"
          >
            <ShieldCheck className="h-4 w-4" />
            Initier le Paiement de {fmt(parseInt(montant) || 0)} FCFA
          </button>
        </div>
      </div>

      {/* MODAL INTERACTIF : PUSH USSD MOBILE MONEY */}
      {etape === "ussd_prompt" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95 text-center">
            {/* Operator Header */}
            <div className="flex flex-col items-center mb-4">
              <span className="text-3xl mb-1">{moyensPaiement.find((m) => m.id === moyen)?.emoji}</span>
              <h3 className="text-base font-bold text-foreground">
                {moyensPaiement.find((m) => m.id === moyen)?.label}
              </h3>
              <p className="text-xs text-muted-foreground">Confirmation du paiement</p>
            </div>

            {/* USSD Message Box */}
            <div className="rounded-2xl bg-secondary/70 p-3.5 border border-border text-xs text-left mb-4 space-y-1">
              <p className="font-semibold text-foreground">Demande de paiement :</p>
              <p className="text-muted-foreground">
                Marchand : <strong>DCOU UY1 (Logement)</strong>
              </p>
              <p className="text-muted-foreground">
                Montant : <strong className="text-foreground text-sm">{fmt(parseInt(montant))} FCFA</strong>
              </p>
              <p className="text-muted-foreground">
                {moyen === "banque" ? (
                  <>Mode : <strong>Versement au guichet</strong></>
                ) : (
                  <>Compte : <strong>+237 {telephone}</strong></>
                )}
              </p>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
              {moyen === "banque"
                ? "Vous déclarez un versement effectué au guichet. Il sera crédité après contrôle de l'agent comptable."
                : "Une demande de paiement sera envoyée sur ce téléphone. Validez-la avec votre code PIN directement sur votre appareil — ne le communiquez jamais sur ce site."}
            </p>

            {error && (
              <p className="text-xs text-destructive font-medium mb-3">{error}</p>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setError("")
                  setEtape("saisie")
                }}
                className="flex-1 rounded-xl py-2.5 text-xs font-semibold text-muted-foreground hover:bg-secondary"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmUssd}
                className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 shadow-sm"
              >
                Confirmer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ÉCRAN D'ATTENTE USSD */}
      {etape === "attente" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl text-center flex flex-col items-center">
            <Loader2 className="h-10 w-10 text-primary animate-spin mb-3" />
            <h3 className="text-base font-bold text-foreground">Traitement de l&apos;encaissement...</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-[240px]">
              En attente de la réponse de l&apos;opérateur et enregistrement de la quittance.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
