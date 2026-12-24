"use client"

import { ArrowUpRight, ArrowDownRight, Minus, type LucideIcon } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

export interface StatKpiProps {
  label: string
  valeur: string | number
  evolution?: string
  unite?: string
  tendance?: "up" | "down" | "neutral"
  icon?: LucideIcon
  description?: string
  onClick?: () => void
  className?: string
}

export function StatKpiCard({
  label,
  valeur,
  evolution,
  unite,
  tendance = "neutral",
  icon: Icon,
  description,
  onClick,
  className = "",
}: StatKpiProps) {
  const { intl } = useI18n()
  const isClickable = !!onClick

  return (
    <div
      onClick={onClick}
      className={`group relative flex flex-col justify-between rounded-3xl border border-border bg-card p-4 transition-all duration-200 lg:p-5 ${
        isClickable ? "cursor-pointer hover:border-primary/50 hover:bg-accent/40" : ""
      } ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-snug text-muted-foreground">{label}</p>
        {Icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground transition-colors group-hover:text-foreground">
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-semibold tracking-tight lg:text-3xl">
            {typeof valeur === "number" ? valeur.toLocaleString(intl) : valeur}
          </span>
          {unite && <span className="text-xs font-normal text-muted-foreground">{unite}</span>}
        </div>

        {evolution && (
          <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
            {tendance === "up" && <ArrowUpRight className="h-3.5 w-3.5 text-foreground" strokeWidth={2} />}
            {tendance === "down" && <ArrowDownRight className="h-3.5 w-3.5 text-destructive" strokeWidth={2} />}
            {tendance === "neutral" && <Minus className="h-3.5 w-3.5" strokeWidth={2} />}
            <span>{evolution}</span>
          </div>
        )}

        {description && <p className="mt-1 text-[11px] text-muted-foreground/80">{description}</p>}
      </div>
    </div>
  )
}
