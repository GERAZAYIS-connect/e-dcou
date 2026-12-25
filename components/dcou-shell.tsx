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
import { LanguageSwitch } from "@/components/shared/language-switch"
import { useSession } from "@/lib/client/stores"
import { useI18n } from "@/lib/i18n/client"
import { peut, roleLabels, type Role, type Section } from "@/lib/types"

type Label = readonly [fr: string, en: string]

const navSections: { id: string; label: Label; items: { label: Label; icon: typeof Home; href: string; section: Section }[] }[] = [
  {
    id: "management",
    label: ["Gestion", "Management"],
    items: [
      { label: ["Vue d'ensemble", "Overview"], icon: LayoutGrid, href: "/dcou", section: "apercu" },
      { label: ["Dossiers", "Applications"], icon: FolderOpen, href: "/dcou/dossiers", section: "dossiers" },
      { label: ["Historique", "History"], icon: History, href: "/dcou/historique", section: "historique" },
      { label: ["Pilotage P1", "P1 monitoring"], icon: Gauge, href: "/dcou/pilotage", section: "pilotage" },
      { label: ["Commission", "Committee"], icon: Users, href: "/dcou/commission", section: "commission" },
      { label: ["Renouvellements", "Renewals"], icon: RefreshCw, href: "/dcou/renouvellements", section: "renouvellements" },
    ],
  },
  {
    id: "operations",
    label: ["Opérations", "Operations"],
    items: [
      { label: ["Cités & chambres", "Halls & rooms"], icon: Building2, href: "/dcou/chambres", section: "chambres" },
      { label: ["États des lieux", "Room inspections"], icon: ClipboardCheck, href: "/dcou/etats-des-lieux", section: "etatsLieux" },
      { label: ["Services P2", "P2 services"], icon: Boxes, href: "/dcou/p2", section: "p2" },
      { label: ["Paiements", "Payments"], icon: CreditCard, href: "/dcou/paiements", section: "paiements" },
      { label: ["Infrastructures", "Facilities"], icon: Wrench, href: "/dcou/infrastructures", section: "infrastructures" },
    ],
  },
  {
    id: "communications",
    label: ["Communication", "Communications"],
    items: [
      { label: ["Notifications", "Notifications"], icon: Bell, href: "/dcou/notifications", section: "notifications" },
      { label: ["Actualités", "News"], icon: Newspaper, href: "/dcou/actualites", section: "actualites" },
      { label: ["Activités", "Activities"], icon: CalendarDays, href: "/dcou/activites", section: "activites" },
      { label: ["Vie des cités", "Residence life"], icon: Megaphone, href: "/dcou/vie-cite", section: "vieCite" },
      { label: ["Archives", "Archives"], icon: Archive, href: "/dcou/archives", section: "archives" },
    ],
  },
  {
    id: "system",
    label: ["Système", "System"],
    items: [
      { label: ["Équipe & accès", "Team & access"], icon: Users, href: "/dcou/equipe", section: "equipe" },
      { label: ["Paramètres", "Settings"], icon: Settings, href: "/dcou/parametres", section: "parametres" },
    ],
  },
]

// Libellés propres au concierge : il ne gère que son bâtiment.
const libellesConcierge: Partial<Record<Section, Label>> = {
  apercu: ["Mon bâtiment", "My building"],
  chambres: ["Chambres & résidents", "Rooms & residents"],
  infrastructures: ["Pannes & maintenance", "Faults & maintenance"],
  notifications: ["Messages aux résidents", "Messages to residents"],
  parametres: ["Mon compte", "My account"],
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
  const { t, s } = useI18n()
  const { user, logout } = useSession()
  const [recherche, setRecherche] = useState("")
  const [menuOuvert, setMenuOuvert] = useState(false)

  const role = user?.role
  const concierge = role === "CONCIERGE"
  const autorise = peut(role, sectionDe(pathname))
  const compte = user && [
    t(roleLabels[user.role], s(user.role)),
    user.batiment && t(`Bâtiment ${user.batiment}`, `Building ${user.batiment}`),
  ].filter(Boolean).join(" · ")
  const navLabel = t("Navigation DCOU", "DCOU navigation")
  const searchLabel = t("Rechercher un dossier", "Search for an application")

  // Le layout contrôle la session ; le shell contrôle l’accès à la rubrique.
  useEffect(() => {
    if (user && !user.enrolementMfaRequis && !autorise) router.replace("/dcou")
  }, [user, autorise, router])

  if (!user || user.role === "ETUDIANT") return null

  if (user.enrolementMfaRequis) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-5 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LanguageSwitch />
          <button type="button" onClick={logout} className="text-sm font-medium text-muted-foreground hover:underline">
            {t("Se déconnecter", "Sign out")}
          </button>
        </div>
        <h1 className="font-heading text-3xl font-medium">{t("Activez la double authentification", "Set up two-factor authentication")}</h1>
        {children}
      </main>
    )
  }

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
            <img src="/blason-uy1.png" alt={t("Blason de l'Université de Yaoundé I", "University of Yaoundé I coat of arms")} className="h-11 w-auto rounded-md bg-white p-0.5" />
            <div className="flex flex-col leading-tight">
              <span className="font-heading text-lg font-medium leading-none">{t("Cités UY1", "UY1 Halls")}</span>
              <span className="text-xs text-muted-foreground">
                {compte || t("Université de Yaoundé I", "University of Yaoundé I")}
              </span>
            </div>
          </div>

          <nav aria-label={navLabel} className="mt-6 flex flex-col gap-4 overflow-y-auto">
            {sections.map((section) => (
              <div key={section.id} className="flex flex-col gap-0.5">
                <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                  {t(...section.label)}
                </p>
                {section.items.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-secondary text-secondary-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                    >
                      <item.icon className={`h-[17px] w-[17px] shrink-0 ${active ? "text-brand" : ""}`} strokeWidth={1.75} />
                      {t(...item.label)}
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
                {t("Vérifier un reçu", "Verify a receipt")}
              </Link>
            )}
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Home className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {t("Accueil", "Home")}
            </Link>
          </div>
        </aside>

        {/* Contenu principal */}
        <div className="flex min-w-0 flex-1 flex-col pb-12">
          {/* En-tête */}
          <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/80 px-3 py-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-8">
            <button
              onClick={() => router.back()}
              aria-label={t("Page précédente", "Previous page")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent lg:hidden"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <div className="flex min-w-0 flex-1 flex-col">
              <h1 className="break-words text-xl leading-tight lg:text-2xl">{title}</h1>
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
                className="hidden items-center gap-2 rounded-full border border-border bg-card px-4 py-2 lg:flex lg:w-56 xl:w-80"
              >
                <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <input
                  type="search"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder={t("Nom, matricule ou n° de dossier", "Name, student ID or application no.")}
                  aria-label={searchLabel}
                  className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
              </form>
            )}

            <LanguageSwitch className="print:hidden" />
            {peut(role, "notifications") && (
              <Link
                href="/dcou/notifications"
                aria-label={t("Notifications", "Notifications")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-accent"
              >
                <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </Link>
            )}
            <div className="relative shrink-0">
              <button
                onClick={() => setMenuOuvert(!menuOuvert)}
                aria-label={t("Menu du compte", "Account menu")}
                aria-expanded={menuOuvert}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground transition-colors hover:bg-accent"
              >
                {user.initiales}
              </button>
              {menuOuvert && (
                <div className="absolute right-0 top-11 z-30 flex w-60 flex-col gap-1 rounded-2xl border border-border bg-card p-2 shadow-lg">
                  <div className="px-3 py-2">
                    <p className="text-sm font-semibold leading-tight">
                      {user.prenom} {user.nom}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {compte}
                    </p>
                  </div>
                  <Link
                    href="/dcou/parametres"
                    onClick={() => setMenuOuvert(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-accent"
                  >
                    <Settings className="h-4 w-4" strokeWidth={1.75} />
                    {concierge ? t("Mon compte", "My account") : t("Paramètres", "Settings")}
                  </Link>
                  {VERIFIE_RECUS.includes(user.role) && (
                    <Link
                      href="/verification"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-accent lg:hidden"
                    >
                      <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                      {t("Vérifier un reçu", "Verify a receipt")}
                    </Link>
                  )}
                  <button
                    onClick={logout}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.75} />
                    {t("Se déconnecter", "Sign out")}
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
                placeholder={t("Rechercher un dossier (nom, matricule, n°)", "Search applications (name, student ID, no.)")}
                aria-label={searchLabel}
                className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </form>
          )}

          {/* Navigation mobile — onglets */}
          <nav aria-label={navLabel} className="flex items-center gap-1 overflow-x-auto border-b border-border px-4 py-2 lg:hidden">
            {navItems.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-secondary text-secondary-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  <item.icon className="h-4 w-4" strokeWidth={1.75} />
                  {t(...item.label)}
                </Link>
              )
            })}
          </nav>

          <main className="flex flex-col gap-6 px-4 py-5 lg:px-8 lg:py-8">
            {autorise ? (
              children
            ) : (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <Lock className="h-10 w-10 text-muted-foreground" strokeWidth={1.5} />
                <p className="text-sm font-medium">{t("Cette rubrique ne concerne pas votre rôle.", "Your role does not have access to this section.")}</p>
                <p className="text-xs text-muted-foreground">{t("Retour à votre tableau de bord…", "Returning to your dashboard…")}</p>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
