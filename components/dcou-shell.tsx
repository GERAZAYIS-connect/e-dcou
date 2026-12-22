"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutGrid,
  FolderOpen,
  History,
  Gauge,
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
  ClipboardCheck,
  Megaphone,
  Newspaper,
  Boxes,
  LogOut,
  ShieldCheck,
  Lock,
} from "lucide-react"
import { useSession } from "@/lib/client/stores"
import { peut, roleLabels, type Role, type Section } from "@/lib/types"

const navSections: { label: string; items: { label: string; icon: typeof Home; href: string; section: Section }[] }[] = [
  {
    label: "Gestion",
    items: [
      { label: "Vue d'ensemble", icon: LayoutGrid, href: "/dcou", section: "apercu" },
      { label: "Dossiers", icon: FolderOpen, href: "/dcou/dossiers", section: "dossiers" },
      { label: "Historique", icon: History, href: "/dcou/historique", section: "historique" },
      { label: "Pilotage P1", icon: Gauge, href: "/dcou/pilotage", section: "pilotage" },
      { label: "Commission", icon: Users, href: "/dcou/commission", section: "commission" },
      { label: "Renouvellements", icon: RefreshCw, href: "/dcou/renouvellements", section: "renouvellements" },
    ],
  },
  {
    label: "Opérations",
    items: [
      { label: "Cités & chambres", icon: Building2, href: "/dcou/chambres", section: "chambres" },
      { label: "États des lieux", icon: ClipboardCheck, href: "/dcou/etats-des-lieux", section: "etatsLieux" },
      { label: "Services P2", icon: Boxes, href: "/dcou/p2", section: "p2" },
      { label: "Paiements", icon: CreditCard, href: "/dcou/paiements", section: "paiements" },
      { label: "Infrastructures", icon: Wrench, href: "/dcou/infrastructures", section: "infrastructures" },
    ],
  },
  {
    label: "Communication",
    items: [
      { label: "Notifications", icon: Bell, href: "/dcou/notifications", section: "notifications" },
      { label: "Actualités", icon: Newspaper, href: "/dcou/actualites", section: "actualites" },
      { label: "Activités", icon: CalendarDays, href: "/dcou/activites", section: "activites" },
      { label: "Vie des cités", icon: Megaphone, href: "/dcou/vie-cite", section: "vieCite" },
      { label: "Archives", icon: Archive, href: "/dcou/archives", section: "archives" },
    ],
  },
  {
    label: "Système",
    items: [
      { label: "Équipe & accès", icon: Users, href: "/dcou/equipe", section: "equipe" },
      { label: "Paramètres", icon: Settings, href: "/dcou/parametres", section: "parametres" },
    ],
  },
]

// Libellés propres au concierge : il ne gère que son bâtiment.
const libellesConcierge: Partial<Record<Section, string>> = {
  apercu: "Mon bâtiment",
  chambres: "Chambres & résidents",
  infrastructures: "Pannes & maintenance",
  notifications: "Messages aux résidents",
  parametres: "Mon compte",
}

// Rôles qui contrôlent des reçus au quotidien (remise des clés, guichet).
const VERIFIE_RECUS: Role[] = ["CONCIERGE", "COMPTABLE"]

function sectionDe(pathname: string): Section {
  const items = navSections.flatMap((s) => s.items).filter((i) => i.href !== "/dcou")
  return items.find((i) => pathname.startsWith(i.href))?.section ?? "apercu"
}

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
  const { user, loaded, logout } = useSession()
  const [recherche, setRecherche] = useState("")
  const [menuOuvert, setMenuOuvert] = useState(false)

  const role = user?.role
  const concierge = role === "CONCIERGE"
  const autorise = peut(role, sectionDe(pathname))

  // L'espace DCOU est réservé au personnel, et chaque rubrique aux rôles qu'elle concerne.
  useEffect(() => {
    if (!loaded) return
    // Cookie présent mais session expirée : retour à la connexion.
    if (!user) window.location.href = `/connexion?next=${encodeURIComponent(pathname)}`
    else if (user.role === "ETUDIANT") router.replace("/etudiant")
    else if (!autorise) router.replace("/dcou")
  }, [loaded, user, autorise, router, pathname])

  const sections = navSections
    .map((s) => ({
      ...s,
      items: s.items
        .filter((i) => peut(role, i.section))
        .map((i) => (concierge ? { ...i, label: libellesConcierge[i.section] ?? i.label } : i)),
    }))
    .filter((s) => s.items.length > 0)
  const navItems = sections.flatMap((s) => s.items)

  const isActive = (href: string) => (href === "/dcou" ? pathname === href : pathname.startsWith(href))

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1400px]">
        {/* Sidebar — desktop uniquement */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-card px-4 py-6 lg:flex">
          <div className="flex items-center gap-2.5 px-2">
            { }
            <img src="/blason-uy1.png" alt="Blason de l'Université de Yaoundé I" className="h-11 w-auto rounded-md bg-white p-0.5" />
            <div className="flex flex-col leading-tight">
              <span className="font-heading text-lg font-medium leading-none">Cités UY1</span>
              <span className="text-xs text-muted-foreground">
                {user ? `${roleLabels[user.role]}${user.batiment ? ` · Bâtiment ${user.batiment}` : ""}` : "Université de Yaoundé I"}
              </span>
            </div>
          </div>

          <nav className="mt-6 flex flex-col gap-4 overflow-y-auto">
            {sections.map((section) => (
              <div key={section.label} className="flex flex-col gap-0.5">
                <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                  {section.label}
                </p>
                {section.items.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-secondary text-secondary-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                    >
                      <item.icon className={`h-[17px] w-[17px] shrink-0 ${active ? "text-brand" : ""}`} strokeWidth={1.75} />
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-0.5">
            {role && VERIFIE_RECUS.includes(role) && (
              <Link
                href="/verification"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />
                Vérifier un reçu
              </Link>
            )}
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Home className="h-[18px] w-[18px]" strokeWidth={1.75} />
              Accueil
            </Link>
          </div>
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
              <h1 className="text-xl leading-tight lg:text-2xl">{title}</h1>
              {subtitle ? (
                <p className="hidden text-xs text-muted-foreground lg:block">{subtitle}</p>
              ) : null}
            </div>

            {/* Recherche de dossier — desktop, pour les rôles qui consultent les dossiers */}
            {peut(role, "dossiers") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  router.push(`/dcou/dossiers?q=${encodeURIComponent(recherche.trim())}`)
                }}
                className="hidden items-center gap-2 rounded-full border border-border bg-card px-4 py-2 lg:flex lg:w-80"
              >
                <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <input
                  type="search"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder="Nom, matricule ou n° de dossier"
                  aria-label="Rechercher un dossier"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </form>
            )}

            {peut(role, "notifications") && (
              <Link
                href="/dcou/notifications"
                aria-label="Notifications"
                className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
              >
                <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </Link>
            )}
            <div className="relative">
              <button
                onClick={() => setMenuOuvert(!menuOuvert)}
                aria-label="Menu du compte"
                aria-expanded={menuOuvert}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground transition-colors hover:bg-accent"
              >
                {user?.initiales ?? "…"}
              </button>
              {menuOuvert && user && (
                <div className="absolute right-0 top-11 z-30 flex w-60 flex-col gap-1 rounded-2xl border border-border bg-card p-2 shadow-lg">
                  <div className="px-3 py-2">
                    <p className="text-sm font-semibold leading-tight">
                      {user.prenom} {user.nom}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {roleLabels[user.role]}
                      {user.batiment ? ` · Bâtiment ${user.batiment}` : ""}
                    </p>
                  </div>
                  <Link
                    href="/dcou/parametres"
                    onClick={() => setMenuOuvert(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-accent"
                  >
                    <Settings className="h-4 w-4" strokeWidth={1.75} />
                    {concierge ? "Mon compte" : "Paramètres"}
                  </Link>
                  {VERIFIE_RECUS.includes(user.role) && (
                    <Link
                      href="/verification"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-accent lg:hidden"
                    >
                      <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                      Vérifier un reçu
                    </Link>
                  )}
                  <button
                    onClick={logout}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                    Se déconnecter
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Recherche mobile : même action que la barre de recherche desktop */}
          {peut(role, "dossiers") && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                router.push(`/dcou/dossiers?q=${encodeURIComponent(recherche.trim())}`)
              }}
              className="flex items-center gap-2 border-b border-border bg-card/50 px-4 py-2 lg:hidden"
            >
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un dossier (nom, matricule, n°)"
                aria-label="Rechercher un dossier"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </form>
          )}

          {/* Navigation mobile — onglets */}
          <nav className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 py-2 lg:hidden">
            {navItems.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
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

          <main className="flex flex-col gap-6 px-4 py-5 lg:px-8 lg:py-8">
            {/* Tant que le rôle n'est pas connu, ou s'il n'a pas accès à la rubrique, le contenu n'est pas affiché. */}
            {!loaded || !user ? (
              <p className="py-16 text-center text-sm text-muted-foreground">Chargement…</p>
            ) : autorise ? (
              children
            ) : (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <Lock className="h-10 w-10 text-muted-foreground" strokeWidth={1.5} />
                <p className="text-sm font-medium">Cette rubrique ne concerne pas votre rôle.</p>
                <p className="text-xs text-muted-foreground">Retour à votre tableau de bord…</p>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
