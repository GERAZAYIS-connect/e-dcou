"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutGrid,
  FolderOpen,
  Building2,
  CreditCard,
  Settings,
  Bell,
  ChevronLeft,
  Home,
  Search,
  Users,
  RefreshCw,
  CalendarDays,
  Wrench,
  Archive,
} from "lucide-react"
import { adminProfil } from "@/lib/mock-data"

const navSections = [
  {
    label: "Gestion",
    items: [
      { label: "Vue d'ensemble", icon: LayoutGrid, href: "/dcou" },
      { label: "Dossiers", icon: FolderOpen, href: "/dcou/dossiers" },
      { label: "Commission", icon: Users, href: "/dcou/commission" },
      { label: "Renouvellements", icon: RefreshCw, href: "/dcou/renouvellements" },
    ],
  },
  {
    label: "Opérations",
    items: [
      { label: "Cités & chambres", icon: Building2, href: "/dcou/chambres" },
      { label: "Paiements", icon: CreditCard, href: "/dcou/paiements" },
      { label: "Infrastructures", icon: Wrench, href: "/dcou/infrastructures" },
    ],
  },
  {
    label: "Communication",
    items: [
      { label: "Notifications", icon: Bell, href: "/dcou/notifications" },
      { label: "Activités", icon: CalendarDays, href: "/dcou/activites" },
      { label: "Archives", icon: Archive, href: "/dcou/archives" },
    ],
  },
  {
    label: "Système",
    items: [
      { label: "Paramètres", icon: Settings, href: "/dcou/parametres" },
    ],
  },
]

// Flat list for mobile tab bar (first 5 most important)
const navItems = navSections.flatMap((s) => s.items)

export function DcouShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1400px]">
        {/* Sidebar — desktop uniquement */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-card px-4 py-6 lg:flex">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight">DCOU Platform</span>
              <span className="text-xs text-muted-foreground">Université de Yaoundé I</span>
            </div>
          </div>

          <nav className="mt-6 flex flex-col gap-4 overflow-y-auto">
            {navSections.map((section) => (
              <div key={section.label} className="flex flex-col gap-0.5">
                <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                  {section.label}
                </p>
                {section.items.map((item) => {
                  const active = pathname === item.href
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-secondary text-secondary-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                    >
                      <item.icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            ))}
          </nav>

          <Link
            href="/"
            className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Home className="h-[18px] w-[18px]" strokeWidth={1.75} />
            Accueil prototype
          </Link>
        </aside>

        {/* Contenu principal */}
        <div className="flex min-w-0 flex-1 flex-col pb-12">
          {/* En-tête */}
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md lg:px-8">
            <button
              onClick={() => router.back()}
              aria-label="Page précédente"
              className="flex h-9 w-9 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent lg:hidden"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <div className="flex flex-1 flex-col">
              <h1 className="text-base font-semibold tracking-tight lg:text-lg">{title}</h1>
              {subtitle ? (
                <p className="hidden text-xs text-muted-foreground lg:block">{subtitle}</p>
              ) : null}
            </div>

            {/* Recherche — desktop */}
            <div className="hidden items-center gap-2 rounded-full border border-border bg-card px-4 py-2 lg:flex lg:w-80">
              <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
              <input
                type="text"
                placeholder="Nom, matricule ou n° de dossier"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>

            <button
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
              {adminProfil.initiales}
            </div>
          </header>

          {/* Navigation mobile — onglets */}
          <nav className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 py-2 lg:hidden">
            {navItems.map((item) => {
              const active = pathname === item.href
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  <item.icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <main className="flex flex-col gap-6 px-4 py-5 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  )
}
