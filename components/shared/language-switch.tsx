"use client"

import { Languages } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { locale, changerLangue, t } = useI18n()
  return (
    <div role="group" aria-label={t("Langue", "Language")} className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-background p-0.5 text-foreground ${className}`}>
      <Languages aria-hidden="true" className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
      {(["fr", "en"] as const).map((langue) => (
        <button key={langue} type="button" lang={langue} aria-label={langue === "fr" ? "Français" : "English"}
          aria-pressed={langue === locale} onClick={() => changerLangue(langue)}
          className={`rounded-full px-2 py-1 text-[11px] font-semibold ${langue === locale ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>
          {langue.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
