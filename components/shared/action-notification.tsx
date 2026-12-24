"use client"

import { CheckCircle2, AlertCircle, Info, X } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

export interface ActionNotificationProps {
  type?: "success" | "error" | "info"
  message: string
  detail?: string
  onDismiss?: () => void
  className?: string
}

export function ActionNotification({
  type = "success",
  message,
  detail,
  onDismiss,
  className = "",
}: ActionNotificationProps) {
  const { t } = useI18n()
  const config = {
    success: {
      icon: CheckCircle2,
      border: "border-primary/30",
      bg: "bg-primary/5",
      iconColor: "text-primary",
    },
    error: {
      icon: AlertCircle,
      border: "border-destructive/30",
      bg: "bg-destructive/5",
      iconColor: "text-destructive",
    },
    info: {
      icon: Info,
      border: "border-border",
      bg: "bg-secondary",
      iconColor: "text-foreground",
    },
  }[type]

  const Icon = config.icon

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border ${config.border} ${config.bg} p-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200 ${className}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${config.iconColor}`} strokeWidth={1.75} />

      <div className="flex flex-1 flex-col">
        <p className="text-sm font-semibold tracking-tight text-foreground">{message}</p>
        {detail && <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{detail}</p>}
      </div>

      {onDismiss && (
        <button
          onClick={onDismiss}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
          aria-label={t("Fermer", "Dismiss")}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
