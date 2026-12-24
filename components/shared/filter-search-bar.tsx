"use client"

import { ReactNode } from "react"
import { Search, X, SlidersHorizontal } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

export interface FilterPill {
  label: string
  value: string
  count?: number
}

interface FilterSearchBarProps {
  searchQuery: string
  onSearchChange: (val: string) => void
  searchPlaceholder?: string
  pills?: FilterPill[]
  activePill?: string
  onPillChange?: (val: string) => void
  showFilterToggle?: boolean
  isFilterOpen?: boolean
  onToggleFilter?: () => void
  actions?: ReactNode
  className?: string
}

export function FilterSearchBar({
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  pills = [],
  activePill,
  onPillChange,
  showFilterToggle = false,
  isFilterOpen = false,
  onToggleFilter,
  actions,
  className = "",
}: FilterSearchBarProps) {
  const { t } = useI18n()
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {/* Top Search + Actions Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search input */}
        <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 shadow-sm transition-colors focus-within:border-primary/50 lg:max-w-md">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.75} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder ?? t("Rechercher…", "Search…")}
            aria-label={t("Rechercher", "Search")}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="text-muted-foreground hover:text-foreground p-0.5 rounded-full"
              aria-label={t("Effacer la recherche", "Clear search")}
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
        </div>

        {/* Buttons / Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {showFilterToggle && (
            <button
              onClick={onToggleFilter}
              className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors ${
                isFilterOpen
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card hover:bg-accent text-foreground"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
              <span>{t("Filtrer", "Filter")}</span>
            </button>
          )}

          {actions}
        </div>
      </div>

      {/* Quick Filter Pills Row (if provided) */}
      {pills.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {pills.map((pill) => {
            const isActive = activePill === pill.value
            return (
              <button
                key={pill.value}
                onClick={() => onPillChange?.(pill.value)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span>{pill.label}</span>
                {pill.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
