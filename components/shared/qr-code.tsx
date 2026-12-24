"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { useI18n } from "@/lib/i18n/client"

/** QR code généré localement dans le navigateur (aucun appel externe). */
export function QrCode({ value, size = 160, className = "" }: { value: string; size?: number; className?: string }) {
  const { t } = useI18n()
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let actif = true
    setSrc(null)
    QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: "M" })
      .then((url) => { if (actif) setSrc(url) })
      .catch(() => { if (actif) setSrc(null) })
    return () => { actif = false }
  }, [value, size])

  if (!src) return <div className={`animate-pulse rounded-lg bg-secondary ${className}`} style={{ width: size, height: size }} />

  return <img src={src} alt={t(`QR code de vérification : ${value}`, `Verification QR code: ${value}`)} width={size} height={size} className={className} />
}
