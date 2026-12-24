"use client"

import { useState } from "react"
import { useI18n } from "@/lib/i18n/client"

interface AvatarInitialsProps {
  initials: string
  name?: string
  /** Photo d'identité du dossier de l'étudiant : affichée à la place des initiales quand elle existe. */
  photoId?: string
  size?: "sm" | "md" | "lg" | "xl"
  statusIndicator?: "online" | "busy" | "offline"
  className?: string
}

export function AvatarInitials({
  initials,
  name,
  photoId,
  size = "md",
  statusIndicator,
  className = "",
}: AvatarInitialsProps) {
  const { t } = useI18n()
  // Photo illisible ou hors du périmètre de l'utilisateur : retour aux initiales.
  const [echec, setEchec] = useState<string | null>(null)
  const sizeClasses = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-12 w-12 text-base",
    xl: "h-16 w-16 text-xl",
  }[size]

  const indicatorClasses = {
    online: "bg-brand",
    busy: "bg-destructive",
    offline: "bg-muted-foreground",
  }

  return (
    <div className={`relative inline-flex shrink-0 ${className}`} title={name || initials}>
      <div
        className={`flex ${sizeClasses} items-center justify-center overflow-hidden rounded-2xl bg-secondary font-semibold text-secondary-foreground shadow-sm`}
      >
        {photoId && echec !== photoId ? (
           
          <img
            src={`/api/files/${photoId}`}
            alt={name ? t(`Photo de ${name}`, `Photo of ${name}`) : ""}
            loading="lazy"
            onError={() => setEchec(photoId)}
            className="h-full w-full object-cover"
          />
        ) : (
          initials.toUpperCase().slice(0, 2)
        )}
      </div>

      {statusIndicator && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background ${indicatorClasses[statusIndicator]}`}
        />
      )}
    </div>
  )
}
