"use client"

import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Circle,
  CircleDot,
} from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

export type AnyStatus =
  | "Attribué"
  | "Retenu"
  | "En examen"
  | "Soumis"
  | "Refusé"
  | "Actif"
  | "Validé"
  | "En attente"
  | "Non répondu"
  | "Libéré"
  | "Disponible"
  | "Complète"
  | "Maintenance"
  | "Confirmé"
  | "En cours"
  | "Échoué"
  | "Ouvert"
  | "Complet"
  | "Passé"
  | "Annonce"
  | "Signalé"
  | "Assigné"
  | "Résolu"
  | "Fermé"
  | "Bon"
  | "Dégradé"
  | "Hors service"
  | "Programmé"
  | "Terminé"
  | string

interface StatusBadgeProps {
  status: AnyStatus
  showIcon?: boolean
  className?: string
  size?: "sm" | "md"
}

const extraStatusLabels: Record<string, string> = {
  Actif: "Active",
  Annonce: "Announcement",
  Assigné: "Assigned",
  Complet: "Full",
  "Hors service": "Out of service",
  "Loyer soldé": "Rent paid in full",
  Passé: "Past",
  Programmé: "Scheduled",
  Signalé: "Reported",
  "Solde restant": "Outstanding balance",
  Terminé: "Completed",
}

export function StatusBadge({ status, showIcon = false, className = "", size = "md" }: StatusBadgeProps) {
  const { t, s } = useI18n()
  const { styleClass, IconComponent } = (() => {
    switch (status) {
      case "Attribué":
      case "Validé":
      case "Confirmé":
      case "Résolu":
      case "Terminé":
      case "Actif":
      case "Bon":
      case "Ouvert":
      case "Disponible":
        return { styleClass: "bg-primary text-primary-foreground border-transparent", IconComponent: CheckCircle2 }

      case "Retenu":
      case "En examen":
      case "En cours":
      case "Assigné":
      case "Programmé":
      case "En attente":
      case "Soumis":
      case "Complète":
        return { styleClass: "bg-secondary text-secondary-foreground border-border", IconComponent: Clock }

      case "Refusé":
      case "Échoué":
      case "Non répondu":
      case "Hors service":
      case "Dégradé":
      case "En maintenance":
      case "Maintenance":
      case "Signalé":
      case "Annonce":
        return { styleClass: "bg-destructive/10 text-destructive border-destructive/20", IconComponent: AlertTriangle }

      case "Passé":
      case "Libéré":
      case "Fermé":
      case "Complet":
        return { styleClass: "bg-muted text-muted-foreground border-border", IconComponent: CircleDot }

      default:
        return { styleClass: "bg-secondary text-secondary-foreground border-border", IconComponent: Circle }
    }
  })()

  const sizeClass = size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium border transition-colors ${sizeClass} ${styleClass} ${className}`}
    >
      {showIcon && <IconComponent className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} strokeWidth={2} />}
      <span>{t(status, Object.hasOwn(extraStatusLabels, status) ? extraStatusLabels[status] : s(status))}</span>
    </span>
  )
}
