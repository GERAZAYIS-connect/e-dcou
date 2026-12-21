"use client"

import { useState } from "react"
import Link from "next/link"
import { Building2, CreditCard, FolderOpen, GraduationCap, KeyRound, LayoutDashboard, Loader2, LogIn, ShieldCheck, UserPlus } from "lucide-react"
import { errorMessage } from "@/lib/client/api"
import { login, register } from "@/lib/client/stores"
import { ActionNotification } from "@/components/shared/action-notification"
import type { SessionUser } from "@/lib/types"

const comptesDemo = [
  { label: "Étudiante", identifiant: "21A0457UY1", icon: GraduationCap },
  { label: "Administrateur", identifiant: "d.abena@dcou.uy1.cm", icon: LayoutDashboard },
  { label: "Gestionnaire", identifiant: "p.nkolo@dcou.uy1.cm", icon: FolderOpen },
  { label: "Comptable", identifiant: "h.tchami@dcou.uy1.cm", icon: CreditCard },
  { label: "Commission", identifiant: "j.essama@dcou.uy1.cm", icon: ShieldCheck },
  { label: "Concierge (Bât. A)", identifiant: "concierge.a@dcou.uy1.cm", icon: KeyRound },
]

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary"

function destination(user: SessionUser) {
  const next = new URLSearchParams(window.location.search).get("next")
  const home = user.role === "ETUDIANT" ? "/etudiant" : "/dcou"
  // On ne suit `next` que s'il reste dans l'espace autorisé pour ce rôle.
  return next && next.startsWith(home) ? next : home
}

export default function ConnexionPage() {
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion")
  const [identifiant, setIdentifiant] = useState("")
  const [motDePasse, setMotDePasse] = useState("")
  const [code2fa, setCode2fa] = useState("")
  const [otpRequis, setOtpRequis] = useState(false)
  const [form, setForm] = useState({ nom: "", prenom: "", matricule: "", email: "", telephone: "" })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPending(true)
    setError("")
    try {
      const user =
        mode === "connexion" ? await login(identifiant, motDePasse, code2fa || undefined) : await register({ ...form, motDePasse })
      window.location.href = destination(user)
    } catch (err) {
      const message = errorMessage(err)
      if (/deux facteurs|vérification/i.test(message)) setOtpRequis(true)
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
        <Link href="/" className="flex items-center gap-3">
          { }
          <img src="/blason-uy1.png" alt="Blason de l'Université de Yaoundé I" className="h-14 w-auto rounded-md bg-white p-0.5" />
          <div className="flex flex-col leading-tight">
            <span className="font-heading text-xl font-medium leading-none">Cités universitaires UY1</span>
            <span className="text-xs text-muted-foreground">Université de Yaoundé I</span>
          </div>
        </Link>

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
                }}
                className={`rounded-full py-2 text-sm font-medium transition-colors ${
                  mode === m ? "bg-background shadow-sm" : "text-muted-foreground"
                }`}
              >
                {m === "connexion" ? "Se connecter" : "Créer un compte étudiant"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
            {mode === "connexion" ? (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">Matricule ou adresse email</span>
                <input
                  required
                  autoFocus
                  value={identifiant}
                  onChange={(e) => setIdentifiant(e.target.value)}
                  placeholder="Votre matricule ou votre adresse email"
                  autoComplete="username"
                  className={inputClass}
                />
              </label>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {field("nom", "Nom")}
                  {field("prenom", "Prénom")}
                </div>
                {field("matricule", "Matricule (tel qu'il figure sur votre carte d'étudiant)", { placeholder: "Ex. 23A0001UY1 ou 22P045", maxLength: 20 })}
                {field("email", "Email", { type: "email", autoComplete: "email" })}
                {field("telephone", "Téléphone", { type: "tel", placeholder: "6 90 12 34 56" })}
              </>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">Mot de passe</span>
              <input
                required
                type="password"
                minLength={mode === "inscription" ? 8 : undefined}
                value={motDePasse}
                onChange={(e) => setMotDePasse(e.target.value)}
                autoComplete={mode === "connexion" ? "current-password" : "new-password"}
                className={inputClass}
              />
              {mode === "inscription" && (
                <span className="text-[11px] text-muted-foreground">8 caractères minimum.</span>
              )}
            </label>

            {mode === "connexion" && otpRequis && (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">Code de vérification à deux facteurs</span>
                <input
                  required
                  autoFocus
                  inputMode="numeric"
                  maxLength={6}
                  value={code2fa}
                  onChange={(e) => setCode2fa(e.target.value.replace(/\D/g, ""))}
                  placeholder="Code à 6 chiffres de votre application d'authentification"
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
              {mode === "connexion" ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>
        </div>

        {mode === "connexion" && process.env.NODE_ENV !== "production" && (
          <div className="rounded-3xl border border-dashed border-border p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Comptes de démonstration
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Mot de passe commun : <span className="font-mono text-foreground">dcou2025</span>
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
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <Link href="/verification" className="text-center text-xs text-muted-foreground underline-offset-4 hover:underline">
          Vérifier l&apos;authenticité d&apos;un reçu de paiement
        </Link>
      </div>
    </div>
  )
}
