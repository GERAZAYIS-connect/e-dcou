"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, ChevronLeft, FileCheck2, Loader2, Search, ShieldCheck, XCircle } from "lucide-react"
import { api } from "@/lib/client/api"
import type { RecuVerification } from "@/lib/types"
import { QrCode } from "@/components/shared/qr-code"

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
              <h1 className="font-semibold tracking-tight">Vérification d&apos;un document</h1>
              <p className="text-xs text-muted-foreground">
                Saisissez le numéro de reçu, le code de validation ou le code d&apos;un procès-verbal.
              </p>
            </div>
          </div>

          <form onSubmit={verifier} className="mt-5 flex gap-2">
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="REC-2025-88921, UY1-DCOU-XXXXX ou PV-..."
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
                <p className="font-semibold tracking-tight">Document authentique</p>
                <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {resultat.type === "PV" ? "Procès-verbal" : "Reçu"}
                </span>
              </div>
              {resultat.type === "PV" && resultat.pv ? (
                <dl className="mt-4 flex flex-col gap-2.5 text-sm">
                  {[
                    ["Session", resultat.pv.session.titre],
                    ["Date", `${resultat.pv.session.date} à ${resultat.pv.session.heure}`],
                    ["Statut", resultat.pv.session.statut],
                    ["Quorum", `${resultat.pv.session.quorum ? "Atteint" : "Non atteint"} (${resultat.pv.session.membresPresents}/${resultat.pv.session.membresTotaux})`],
                    ["Dossiers délibérés", String(resultat.pv.dossiers.length)],
                    ["Code du document", resultat.code],
                    ["Signé le", resultat.signeLe],
                  ].map(([label, val]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-medium">{val}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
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
                    ["Code de validation", resultat.code],
                    ["Signé le", resultat.signeLe],
                  ].map(([label, val]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-medium">{val}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {resultat.verificationUrl && (
                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                  <QrCode value={resultat.verificationUrl} size={80} className="shrink-0 rounded-lg bg-white p-1" />
                  <div className="min-w-0 text-[11px] leading-relaxed text-muted-foreground">
                    <p className="flex items-center gap-1 font-semibold text-foreground">
                      <FileCheck2 className="h-3.5 w-3.5 text-primary" />
                      Signature numérique vérifiée
                    </p>
                    <p className="mt-0.5 font-mono break-all">{resultat.signature?.slice(0, 40)}…</p>
                    <p className="mt-0.5">Scannez ce QR code pour retrouver cette vérification.</p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-5">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" strokeWidth={1.75} />
              <div>
                <p className="font-semibold tracking-tight">Document introuvable ou invalide</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Aucun document signé ne correspond à ce code. Vérifiez la saisie ou adressez-vous à la DCOU.
                </p>
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}
