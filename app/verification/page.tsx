"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, ChevronLeft, Loader2, Search, ShieldCheck, XCircle } from "lucide-react"
import { api } from "@/lib/client/api"
import type { RecuVerification } from "@/lib/types"

export default function VerificationPage() {
  const [code, setCode] = useState("")
  const [pending, setPending] = useState(false)
  const [resultat, setResultat] = useState<RecuVerification | null>(null)

  const verifier = async (e: React.FormEvent) => {
    e.preventDefault()
    setPending(true)
    try {
      setResultat(await api<RecuVerification>(`/verification/${encodeURIComponent(code.trim())}`))
    } catch {
      setResultat({ valide: false })
    }
    setPending(false)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-5">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          Accueil
        </Link>

        <div className="rounded-3xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="font-semibold tracking-tight">Vérification d&apos;un reçu</h1>
              <p className="text-xs text-muted-foreground">
                Saisissez le numéro de reçu ou le code de validation imprimé sur le document.
              </p>
            </div>
          </div>

          <form onSubmit={verifier} className="mt-5 flex gap-2">
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="REC-2025-88921 ou UY1-DCOU-XXXXX"
              className="w-full rounded-full border border-border bg-background px-4 py-2.5 font-mono text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={pending}
              aria-label="Vérifier"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" strokeWidth={2} />}
            </button>
          </form>
        </div>

        {resultat &&
          (resultat.valide ? (
            <div className="rounded-3xl border border-primary/30 bg-primary/5 p-5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-primary" strokeWidth={1.75} />
                <p className="font-semibold tracking-tight">Reçu authentique</p>
              </div>
              <dl className="mt-4 flex flex-col gap-2.5 text-sm">
                {[
                  ["Reçu", resultat.recuNumero],
                  ["Transaction", resultat.ref],
                  ["Bénéficiaire", resultat.nom],
                  ["Matricule", resultat.matricule],
                  ["Montant", `${resultat.montant?.toLocaleString("fr-FR")} FCFA`],
                  ["Moyen", resultat.moyen],
                  ["Date", resultat.date],
                  ["Chambre", resultat.chambre || "—"],
                  ["Statut", resultat.statut],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-right font-medium">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-5">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" strokeWidth={1.75} />
              <div>
                <p className="font-semibold tracking-tight">Reçu introuvable</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Aucun paiement ne correspond à ce code. Vérifiez la saisie ou adressez-vous à l&apos;agent comptable
                  de la DCOU.
                </p>
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}
