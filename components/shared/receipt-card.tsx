"use client"

import { useI18n } from "@/lib/i18n/client"

import { useEffect, useState } from "react"
import { Receipt, Copy, Check, Download, ShieldCheck } from "lucide-react"
import { recuPdf } from "@/lib/client/pdf"
import { api } from "@/lib/client/api"
import type { RecuVerification } from "@/lib/types"
import { Separator } from "@/components/ui/separator"
import { DigitalSeal3D } from "@/components/three/digital-seal-3d"
import { QrCode } from "@/components/shared/qr-code"

export interface ReceiptRow {
  label: string
  value: string
  highlight?: boolean
}

interface ReceiptCardProps {
  reference: string
  title?: string
  rows: ReceiptRow[]
  totalAmount?: number
  remainingAmount?: number
  currency?: string
  date?: string
  show3DSeal?: boolean
  className?: string
}

export function ReceiptCard({
  reference,
  title,
  rows,
  totalAmount,
  remainingAmount,
  currency = "FCFA",
  date,
  show3DSeal = true,
  className = "",
}: ReceiptCardProps) {
  const { t, intl, locale } = useI18n()
  const titre = title ?? t("Reçu Numérique Officiel", "Official digital receipt")
  const formatNombre = t("fr-FR", intl)
  const [copied, setCopied] = useState(false)
  const [verification, setVerification] = useState<RecuVerification | null>(null)

  useEffect(() => {
    let actif = true
    setVerification(null)
    api<RecuVerification>(`/verification/${encodeURIComponent(reference)}`)
      .then((v) => { if (actif && v.valide) setVerification(v) })
      .catch(() => {})
    return () => { actif = false }
  }, [reference])

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(reference).catch(() => {})
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const telecharger = () =>
    recuPdf({
      reference,
      titre,
      lignes: rows.map((r): [string, string] => [r.label, r.value]),
      montant: totalAmount,
      reste: remainingAmount,
      verification: verification?.verificationUrl
        ? { url: verification.verificationUrl, code: verification.code, signature: verification.signature }
        : undefined,
    }, locale)

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-sm ${className}`}
    >
      {/* Decorative Guilloche Lines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
          backgroundSize: "16px 16px",
        }}
      />

      {/* Header */}
      <div className="relative flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            <span>DCOU · UY1</span>
            <span>·</span>
            <span>{t("RÉPUBLIQUE DU CAMEROUN", "REPUBLIC OF CAMEROON")}</span>
          </div>
          <h3 className="mt-1 text-base font-semibold tracking-tight">{titre}</h3>
          <p className="font-mono text-xs text-muted-foreground mt-0.5">{t("Réf. ", "Ref. ")}{reference}</p>
        </div>

        {show3DSeal ? (
          <div className="shrink-0 -mr-2 -mt-2">
            <DigitalSeal3D size={80} />
          </div>
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-foreground">
            <Receipt className="h-5 w-5" strokeWidth={1.75} />
          </div>
        )}
      </div>

      <Separator className="my-4" />

      {/* Rows Table */}
      <div className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground">{r.label}</span>
            <span className={`font-medium text-right ${r.highlight ? "font-semibold text-foreground" : ""}`}>
              {r.value}
            </span>
          </div>
        ))}
      </div>

      {/* Financial Summary */}
      {totalAmount !== undefined && (
        <>
          <Separator className="my-4" />
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("Montant réglé", "Amount paid")}
            </span>
            <span className="text-xl font-bold tracking-tight text-foreground">
              {totalAmount.toLocaleString(formatNombre)} {currency}
            </span>
          </div>

          {remainingAmount !== undefined && remainingAmount > 0 && (
            <div className="mt-2 rounded-xl bg-secondary/80 px-3 py-2 text-xs flex justify-between text-muted-foreground">
              <span>{t("Solde restant à régler", "Balance due")}</span>
              <span className="font-semibold text-foreground">
                {remainingAmount.toLocaleString(formatNombre)} {currency}
              </span>
            </div>
          )}
        </>
      )}

      {/* Action Buttons */}
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          onClick={handleCopy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-secondary py-2.5 text-xs font-medium transition-colors hover:bg-accent"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? t("Référence copiée !", "Reference copied!") : t("Copier réf.", "Copy reference")}</span>
        </button>

        <button
          onClick={telecharger}
          aria-label={t("Télécharger le reçu en PDF", "Download receipt as PDF")}
          className="flex items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Download className="h-3.5 w-3.5" />
          <span>PDF</span>
        </button>
      </div>

      {verification?.verificationUrl && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-secondary/40 p-3">
          <QrCode value={verification.verificationUrl} size={72} className="shrink-0 rounded-lg bg-white p-1" />
          <div className="min-w-0 text-[10px] leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">{t("Document signé numériquement", "Digitally signed document")}</p>
            <p className="mt-0.5 font-mono break-all">{verification.code}</p>
            <p className="mt-0.5">{t("Scannez le QR code pour vérifier l'authenticité en ligne.", "Scan the QR code to verify authenticity online.")}</p>
          </div>
        </div>
      )}

      {/* Footer Security Watermark */}
      <div className="mt-4 flex items-center gap-1.5 text-[10px] text-muted-foreground/70">
        <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" />
        <span>{t("Document certifié numériquement par la Direction du Centre des Œuvres Universitaires", "Digitally certified by the University Student Services Directorate (DCOU)")}</span>
      </div>
    </div>
  )
}
