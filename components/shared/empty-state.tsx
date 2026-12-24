"use client"

import { ReactNode } from "react"
import { FolderSearch, type LucideIcon } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

interface EmptyStateProps {
  icon?: LucideIcon
  title?: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon = FolderSearch,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  const { t } = useI18n()
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/50 p-8 text-center sm:p-12 ${className}`}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <Icon className="h-7 w-7" strokeWidth={1.5} />
      </div>

      <h3 className="mt-4 text-base font-semibold tracking-tight">{title ?? t("Aucun élément trouvé", "No items found")}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
        {description ?? t("Aucun résultat ne correspond à vos critères de recherche ou de filtrage.", "No results match your search or filters.")}
      </p>

      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
