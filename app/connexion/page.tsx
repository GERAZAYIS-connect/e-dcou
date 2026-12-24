"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { CreditCard, Eye, EyeOff, FolderOpen, GraduationCap, KeyRound, LayoutDashboard, Loader2, LogIn, ShieldCheck, UserPlus } from "lucide-react"
import { api, errorMessage } from "@/lib/client/api"
import { ageDansLimites, ageRevolu, messageLimiteAge } from "@/lib/age"
import { login, register } from "@/lib/client/stores"
import { ActionNotification } from "@/components/shared/action-notification"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { useI18n } from "@/lib/i18n/client"
import type { SessionUser } from "@/lib/types"

const comptesDemo = [
  { label: "Étudiante", en: "Student", identifiant: "21A0457UY1", icon: GraduationCap },
  { label: "Administrateur", en: "Administrator", identifiant: "d.abena@dcou.uy1.cm", icon: LayoutDashboard },
  { label: "Gestionnaire", en: "Housing officer", identifiant: "p.nkolo@dcou.uy1.cm", icon: FolderOpen },
  { label: "Comptable", en: "Accountant", identifiant: "h.tchami@dcou.uy1.cm", icon: CreditCard },
  { label: "Commission", en: "Committee member", identifiant: "j.essama@dcou.uy1.cm", icon: ShieldCheck },
  { label: "Concierge (Bât. A)", en: "Caretaker (Building A)", identifiant: "concierge.a@dcou.uy1.cm", icon: KeyRound },
]

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary"

function destination(user: SessionUser) {
  if (user.enrolementMfaRequis) return "/dcou/parametres"
  const next = new URLSearchParams(window.location.search).get("next")
  const home = user.role === "ETUDIANT" ? "/etudiant" : "/dcou"
  // On ne suit `next` que s'il reste dans l'espace autorisé pour ce rôle.
  return next && next.startsWith(home) ? next : home
}

export default function ConnexionPage() {
  const { t } = useI18n()
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion")
  const [identifiant, setIdentifiant] = useState("")
  const [motDePasse, setMotDePasse] = useState("")
  const [motDePasseVisible, setMotDePasseVisible] = useState(false)
  const [code2fa, setCode2fa] = useState("")
  const [otpRequis, setOtpRequis] = useState(false)
  const [form, setForm] = useState({ nom: "", prenom: "", matricule: "", email: "", telephone: "", dateNaissance: "" })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [limites, setLimites] = useState({ ageMin: 16, ageMax: 30 })

  useEffect(() => {
    void api<{ ageMin: number; ageMax: number }>("/acces-cite")
      .then(setLimites)
      .catch(() => {})
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPending(true)
    setError("")
    try {
      if (mode === "inscription") {
        const aujourdhui = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Douala" })
        const age = ageRevolu(form.dateNaissance, aujourdhui)
        if (age === null) throw new Error(t("Date de naissance invalide.", "Enter a valid date of birth."))
        if (!ageDansLimites(age, limites.ageMin, limites.ageMax)) throw new Error(t(messageLimiteAge(limites.ageMin, limites.ageMax), `University housing is available to students aged ${limites.ageMin} to ${limites.ageMax}.`))
      }
      const user =
        mode === "connexion" ? await login(identifiant, motDePasse, code2fa || undefined) : await register({ ...form, motDePasse })
      window.location.href = destination(user)
    } catch (err) {
      const message = errorMessage(err)
      if (mode === "connexion" && /deux facteurs|vérification|two-factor|verification code/i.test(message)) setOtpRequis(true)
      setError(message)
      setPending(false)
    }
  }

  const field = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input
        required
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className={inputClass}
        {...props}
      />
    </label>
  )

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 sm:gap-3">
            <img src="/blason-uy1.png" alt={t("Blason de l'Université de Yaoundé I", "University of Yaoundé I coat of arms")} className="h-12 w-auto shrink-0 rounded-md bg-white p-0.5 sm:h-14" />
            <div className="flex flex-col leading-tight">
              <span className="font-heading text-xl font-medium leading-none">{t("Cités universitaires UY1", "UY1 University Residences")}</span>
              <span className="text-xs text-muted-foreground">{t("Université de Yaoundé I", "University of Yaoundé I")}</span>
            </div>
          </Link>
          <LanguageSwitch />
        </div>

        <div className="rounded-3xl border border-border bg-card p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
            {(["connexion", "inscription"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m)
                  setError("")
                  setOtpRequis(false)
                  setCode2fa("")
                  setMotDePasseVisible(false)
                }}
                className={`rounded-full py-2 text-sm font-medium transition-colors ${
                  mode === m ? "bg-background shadow-sm" : "text-muted-foreground"
                }`}
              >
                {m === "connexion" ? t("Se connecter", "Sign in") : t("Créer un compte étudiant", "Create a student account")}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
            {mode === "connexion" ? (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">{t("Matricule ou adresse email", "Student ID or email address")}</span>
                <input
                  required
                  autoFocus
                  value={identifiant}
                  onChange={(e) => setIdentifiant(e.target.value)}
                  placeholder={t("Votre matricule ou votre adresse email", "Your student ID or email address")}
                  autoComplete="username"
                  className={inputClass}
                />
              </label>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {field("nom", t("Nom", "Last name"))}
                  {field("prenom", t("Prénom", "First name"))}
                </div>
                {field("matricule", t("Matricule (tel qu'il figure sur votre carte d'étudiant)", "Student ID (as shown on your student card)"), { placeholder: t("Ex. 23A0001UY1 ou 22P045", "e.g. 23A0001UY1 or 22P045"), maxLength: 20 })}
                {field("email", "Email", { type: "email", autoComplete: "email" })}
                {field("telephone", t("Téléphone", "Phone number"), { type: "tel", placeholder: "6 90 12 34 56" })}
                {field("dateNaissance", t("Date de naissance", "Date of birth"), { type: "date" })}
                <p className="text-[11px] text-muted-foreground">
                  {t(`Accès à la cité : ${limites.ageMin} à ${limites.ageMax} ans.`, `University housing: ages ${limites.ageMin} to ${limites.ageMax}.`)}
                </p>
              </>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="mot-de-passe" className="text-xs font-medium text-muted-foreground">{t("Mot de passe", "Password")}</label>
              <div className="relative">
                <input
                  id="mot-de-passe"
                  required
                  type={motDePasseVisible ? "text" : "password"}
                  minLength={mode === "inscription" ? 8 : undefined}
                  value={motDePasse}
                  onChange={(e) => setMotDePasse(e.target.value)}
                  autoComplete={mode === "connexion" ? "current-password" : "new-password"}
                  aria-describedby={mode === "inscription" ? "mot-de-passe-aide" : undefined}
                  className={`${inputClass} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setMotDePasseVisible((visible) => !visible)}
                  aria-label={motDePasseVisible ? t("Masquer le mot de passe", "Hide password") : t("Afficher le mot de passe", "Show password")}
                  aria-controls="mot-de-passe"
                  className="absolute inset-y-1 right-1 grid w-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {motDePasseVisible ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                </button>
              </div>
              {mode === "inscription" && (
                <span id="mot-de-passe-aide" className="text-[11px] text-muted-foreground">{t("8 caractères minimum.", "At least 8 characters.")}</span>
              )}
            </div>

            {mode === "connexion" && otpRequis && (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">{t("Code de vérification à deux facteurs", "Two-factor verification code")}</span>
                <input
                  required
                  autoFocus
                  inputMode="numeric"
                  maxLength={6}
                  value={code2fa}
                  onChange={(e) => setCode2fa(e.target.value.replace(/\D/g, ""))}
                  placeholder={t("Code à 6 chiffres de votre application d'authentification", "Six-digit code from your authenticator app")}
                  autoComplete="one-time-code"
                  className={inputClass}
                />
              </label>
            )}

            {error && <ActionNotification type="error" message={error} />}

            <button
              type="submit"
              disabled={pending}
              className="mt-1 flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "connexion" ? (
                <LogIn className="h-4 w-4" strokeWidth={2} />
              ) : (
                <UserPlus className="h-4 w-4" strokeWidth={2} />
              )}
              {mode === "connexion" ? t("Se connecter", "Sign in") : t("Créer mon compte", "Create my account")}
            </button>
          </form>
        </div>

        {mode === "connexion" && process.env.NODE_ENV !== "production" && (
          <div className="rounded-3xl border border-dashed border-border p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Comptes de démonstration", "Demo accounts")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Mot de passe commun :", "Shared password:")} <span className="font-mono text-foreground">dcou2025</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {comptesDemo.map((c) => (
                <button
                  key={c.identifiant}
                  type="button"
                  onClick={() => {
                    setIdentifiant(c.identifiant)
                    setMotDePasse("dcou2025")
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
                >
                  <c.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {t(c.label, c.en)}
                </button>
              ))}
            </div>
          </div>
        )}

        <Link href="/verification" className="text-center text-xs text-muted-foreground underline-offset-4 hover:underline">
          {t("Vérifier l'authenticité d'un reçu de paiement", "Verify a payment receipt")}
        </Link>
      </div>
    </div>
  )
}
