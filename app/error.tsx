"use client"

import { AlertTriangle } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"
import { LanguageSwitch } from "@/components/shared/language-switch"

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="h-7 w-7" strokeWidth={1.5} />
      </div>
      <h1 className="text-3xl">{t("Une erreur est survenue", "Something went wrong")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {t("La page n'a pas pu s'afficher. Réessayez ; si le problème persiste, contactez l'administrateur", "The page could not be displayed. Try again, or contact the administrator if the problem persists")}
        {error.digest ? t(` (référence ${error.digest})`, ` (reference ${error.digest})`) : ""}.
      </p>
      <button
        onClick={reset}
        className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        {t("Réessayer", "Try again")}
      </button>
      <LanguageSwitch />
    </div>
  )
}
