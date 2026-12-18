import { Badge } from "@/components/ui/badge"
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  Circle,
  CircleDot,
  Wrench,
  DoorOpen,
  Sparkles,
} from "lucide-react"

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

export function StatusBadge({ status, showIcon = false, className = "", size = "md" }: StatusBadgeProps) {
  let styleClass = "bg-secondary text-secondary-foreground border-border"
  let IconComponent = Circle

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
      styleClass = "bg-primary text-primary-foreground border-transparent"
      IconComponent = CheckCircle2
      break

    case "Retenu":
    case "En examen":
    case "En cours":
    case "Assigné":
    case "Programmé":
    case "En attente":
    case "Soumis":
    case "Complète":
      styleClass = "bg-secondary text-secondary-foreground border-border"
      IconComponent = Clock
      break

    case "Refusé":
    case "Échoué":
    case "Non répondu":
    case "Hors service":
    case "Dégradé":
    case "Maintenance":
    case "Signalé":
    case "Annonce":
      styleClass = "bg-destructive/10 text-destructive border-destructive/20"
      IconComponent = AlertTriangle
      break

    case "Passé":
    case "Libéré":
    case "Fermé":
    case "Complet":
      styleClass = "bg-muted text-muted-foreground border-border"
      IconComponent = CircleDot
      break

    default:
      styleClass = "bg-secondary text-secondary-foreground border-border"
      IconComponent = Circle
  }

  const sizeClass = size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium border transition-colors ${sizeClass} ${styleClass} ${className}`}
    >
      {showIcon && <IconComponent className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} strokeWidth={2} />}
      <span>{status}</span>
    </span>
  )
}
