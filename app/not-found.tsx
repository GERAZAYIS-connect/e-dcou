import Link from "next/link"
import { Compass } from "lucide-react"

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <Compass className="h-7 w-7" strokeWidth={1.5} />
      </div>
      <h1 className="text-3xl">Page introuvable</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Cette adresse ne correspond à aucune page de la plateforme DCOU.
      </p>
      <Link
        href="/"
        className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        Retour à l&apos;accueil
      </Link>
    </div>
  )
}
