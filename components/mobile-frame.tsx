"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ChevronLeft,
  CreditCard,
  FolderOpen,
  Home,
  CalendarDays,
  Wrench,
  FileText,
  RefreshCw,
  Scale,
  ClipboardCheck,
  Megaphone,
  HeartHandshake,
  LogOut,
  Plus,
} from "lucide-react"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { useSession } from "@/lib/client/stores"
import { useI18n } from "@/lib/i18n/client"

const onglets = [
  { label: ["Accueil", "Home"], href: "/etudiant", icon: Home },
  { label: ["Dossier", "Application"], href: "/etudiant/dossier", icon: FolderOpen },
  { label: ["Paiement", "Payment"], href: "/etudiant/paiement", icon: CreditCard },
  { label: ["États", "Checks"], href: "/etudiant/etat-des-lieux", icon: ClipboardCheck },
  { label: ["Activités", "Activities"], href: "/etudiant/activites", icon: CalendarDays },
  { label: ["Panne", "Report"], href: "/etudiant/signalement", icon: Wrench },
] as const

const sectionsDesktop = [
  {
    id: "housing",
    label: ["Logement", "Housing"],
    items: [
      { label: ["Accueil", "Home"], href: "/etudiant", icon: Home },
      { label: ["Mon dossier", "My application"], href: "/etudiant/dossier", icon: FolderOpen },
      { label: ["Ma fiche de logement", "My housing form"], href: "/etudiant/fiche", icon: FileText },
      { label: ["État des lieux", "Room inspection"], href: "/etudiant/etat-des-lieux", icon: ClipboardCheck },
      { label: ["Nouvelle demande", "New application"], href: "/etudiant/demande", icon: Plus },
    ],
  },
  {
    id: "services",
    label: ["Démarches", "Housing services"],
    items: [
      { label: ["Paiement du loyer", "Pay rent"], href: "/etudiant/paiement", icon: CreditCard },
      { label: ["Renouvellement", "Renewal"], href: "/etudiant/renouvellement", icon: RefreshCw },
      { label: ["Recours", "Appeals"], href: "/etudiant/recours", icon: Scale },
    ],
  },
  {
    id: "residence",
    label: ["Vie des cités", "Residence life"],
    items: [
      { label: ["Activités", "Activities"], href: "/etudiant/activites", icon: CalendarDays },
      { label: ["Vie de la cité", "Residence life"], href: "/etudiant/vie-cite", icon: Megaphone },
      { label: ["Services & vie résidentielle", "Services & residence life"], href: "/etudiant/services", icon: HeartHandshake },
      { label: ["Signaler une panne", "Report a fault"], href: "/etudiant/signalement", icon: Wrench },
    ],
  },
] as const

export function MobileTopBar({ title }: { title: string }) {
  const pathname = usePathname()
  const { t } = useI18n()
  const { user, loaded, logout } = useSession()
  const racine = pathname === "/etudiant"
  const navigation = t("Navigation étudiant", "Student navigation")

  const estActif = (href: string) => (href === "/etudiant" ? pathname === href : pathname.startsWith(href))

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md lg:gap-3 lg:px-8 lg:py-4 print:hidden">
        <Link
          href={racine ? "/" : "/etudiant"}
          aria-label={racine ? t("Retour à l'accueil", "Back to home") : t("Retour à l'espace étudiant", "Back to the student portal")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent lg:hidden"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
        </Link>
        <h1 className="min-w-0 flex-1 break-words text-xl leading-tight lg:font-heading lg:text-2xl lg:font-medium lg:leading-tight">{title}</h1>
        {user?.role === "ETUDIANT" && <LanguageSwitch />}
      </header>

      {/* Navigation mobile — barre d'onglets fixe en bas */}
      <nav
        aria-label={navigation}
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur-md lg:hidden print:hidden"
      >
        <ul className="mx-auto flex max-w-md items-stretch justify-between px-1 sm:px-2">
          {onglets.map((o) => {
            const actif = estActif(o.href)
            return (
              <li key={o.href} className="min-w-0 flex-1">
                <Link
                  href={o.href}
                  aria-current={actif ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
                    actif ? "text-brand" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <o.icon className="h-5 w-5" strokeWidth={actif ? 2.25 : 1.75} />
                  {t(o.label[0], o.label[1])}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Barre latérale desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-card px-4 py-6 lg:flex print:hidden">
        <Link href="/etudiant" className="flex items-center gap-2.5 px-2">
          { }
          <img src="/blason-uy1.png" alt={t("Blason de l'Université de Yaoundé I", "University of Yaoundé I coat of arms")} className="h-11 w-auto rounded-md bg-white p-0.5" />
          <div className="flex flex-col leading-tight">
            <span className="font-heading text-lg font-medium leading-none">{t("Cités UY1", "UY1 Halls")}</span>
            <span className="text-xs text-muted-foreground">{t("Espace étudiant", "Student portal")}</span>
          </div>
        </Link>

        <nav aria-label={navigation} className="mt-6 flex flex-1 flex-col gap-5 overflow-y-auto">
          {sectionsDesktop.map((section) => (
            <div key={section.id} className="flex flex-col gap-0.5">
              <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                {t(section.label[0], section.label[1])}
              </p>
              {section.items.map((item) => {
                const actif = estActif(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={actif ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      actif
                        ? "bg-secondary text-secondary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`}
                  >
                    <item.icon className={`h-[17px] w-[17px] shrink-0 ${actif ? "text-brand" : ""}`} strokeWidth={1.75} />
                    {t(item.label[0], item.label[1])}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="mt-4 flex flex-col gap-1 border-t border-border pt-4">
          {loaded && user && (
            <div className="flex items-center gap-2.5 px-2 pb-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
                {user.initiales}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold leading-tight">
                  {user.prenom} {user.nom}
                </span>
                <span className="truncate text-xs text-muted-foreground">{user.matricule ?? user.email}</span>
              </div>
              <button
                onClick={logout}
                aria-label={t("Se déconnecter", "Sign out")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          )}
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Home className="h-[18px] w-[18px]" strokeWidth={1.75} />
            {t("Site de l'UY1", "UY1 website")}
          </Link>
        </div>
      </aside>
    </>
  )
}
