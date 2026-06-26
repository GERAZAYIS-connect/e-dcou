import Link from "next/link"
import { ChevronLeft } from "lucide-react"

export function MobileTopBar({ title }: { title: string }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
      <Link
        href="/"
        aria-label="Retour à l'accueil"
        className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent"
      >
        <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
      </Link>
      <h1 className="text-base font-semibold tracking-tight">{title}</h1>
    </header>
  )
}
