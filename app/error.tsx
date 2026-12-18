"use client"

import { AlertTriangle } from "lucide-react"

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="h-7 w-7" strokeWidth={1.5} />
      </div>
      <h1 className="text-3xl">Une erreur est survenue</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        La page n&apos;a pas pu s&apos;afficher. Réessayez ; si le problème persiste, contactez l&apos;administrateur
        {error.digest ? ` (référence ${error.digest})` : ""}.
      </p>
      <button
        onClick={reset}
        className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        Réessayer
      </button>
    </div>
  )
}
