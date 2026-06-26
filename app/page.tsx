import Link from "next/link"
import {
  ArrowUpRight,
  GraduationCap,
  LayoutDashboard,
  Building2,
  FolderOpen,
  Users,
  CreditCard,
  RefreshCw,
  Bell,
  CalendarDays,
  Wrench,
  Archive,
  ChevronRight,
} from "lucide-react"

const modules = [
  {
    id: "M1",
    titre: "Dossiers de logement",
    description: "Dépôt numérique, suivi en temps réel, tableau de bord étudiant.",
    icon: FolderOpen,
    href: "/etudiant",
    side: "Étudiant",
  },
  {
    id: "M2",
    titre: "Commission d'attribution",
    description: "Interface membres, notation, vote électronique, listes générées.",
    icon: Users,
    href: "/dcou/commission",
    side: "Admin",
  },
  {
    id: "M3",
    titre: "Paiement Mobile Money",
    description: "MTN MoMo, Orange Money, reçu numérique, réconciliation auto.",
    icon: CreditCard,
    href: "/etudiant",
    side: "Étudiant",
  },
  {
    id: "M4",
    titre: "Registre numérique des bâtiments",
    description: "Cartographie des bâtiments A–L, fiche chambre, vue temps réel.",
    icon: Building2,
    href: "/dcou/chambres",
    side: "Admin",
  },
  {
    id: "M5",
    titre: "Renouvellement automatisé",
    description: "Notification, formulaire pré-rempli, validation en un clic.",
    icon: RefreshCw,
    href: "/dcou/renouvellements",
    side: "Admin",
  },
  {
    id: "M6",
    titre: "Notifications & Alertes",
    description: "SMS et email à chaque statut, communication de masse.",
    icon: Bell,
    href: "/dcou/notifications",
    side: "Admin",
  },
  {
    id: "M7",
    titre: "Activités des bâtiments",
    description: "Calendrier, inscription en ligne, associations, annonces.",
    icon: CalendarDays,
    href: "/dcou/activites",
    side: "Admin + Étudiant",
  },
  {
    id: "M8",
    titre: "Gestion des infrastructures",
    description: "Inventaire, signalements, tickets de maintenance, planning.",
    icon: Wrench,
    href: "/dcou/infrastructures",
    side: "Admin",
  },
  {
    id: "M9",
    titre: "Archives administratives",
    description: "Numérisation, recherche indexée, téléchargement sécurisé.",
    icon: Archive,
    href: "/dcou/archives",
    side: "Admin",
  },
]

export default function Home() {
  return (
    <div className="min-h-dvh bg-background">
      {/* Hero */}
      <header className="relative overflow-hidden border-b border-border bg-card px-5 py-14 lg:py-20">
        {/* Grid décoratif */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="relative mx-auto max-w-3xl">
          {/* Identité institutionnelle */}
          <div className="flex flex-col gap-0.5 text-xs font-medium uppercase tracking-widest text-muted-foreground">
            <span>République du Cameroun</span>
            <span>Université de Yaoundé I</span>
          </div>

          <div className="mt-6 flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary shadow-lg">
              <Building2 className="h-7 w-7 text-primary-foreground" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight lg:text-4xl">
                DCOU Digital Platform
              </h1>
              <p className="text-sm text-muted-foreground">
                Direction du Centre des Œuvres Universitaires
              </p>
            </div>
          </div>

          <p className="mt-5 max-w-xl text-pretty leading-relaxed text-muted-foreground">
            Prototype de numérisation de la gestion des bâtiments universitaires UY1 — de la
            demande de logement jusqu'à la maintenance des infrastructures.
          </p>

          {/* CTA principaux */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/etudiant"
              className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <GraduationCap className="h-4 w-4" strokeWidth={2} />
              Espace étudiant
            </Link>
            <Link
              href="/dcou"
              className="flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-medium transition-colors hover:bg-accent"
            >
              <LayoutDashboard className="h-4 w-4" strokeWidth={2} />
              Tableau de bord DCOU
            </Link>
          </div>
        </div>
      </header>

      {/* Modules */}
      <main className="mx-auto max-w-3xl px-5 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            9 modules fonctionnels
          </h2>
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            v1.0 · Prototype
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <Link
              key={m.id}
              href={m.href}
              className="group flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <m.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {m.id}
                  </span>
                  <ChevronRight
                    className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                    strokeWidth={2}
                  />
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-1">
                <h3 className="font-semibold leading-snug tracking-tight">{m.titre}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{m.description}</p>
              </div>

              <span className="w-fit rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {m.side}
              </span>
            </Link>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border px-5 py-6">
        <div className="mx-auto max-w-3xl flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Document confidentiel — Usage interne DCOU / UY1
          </p>
          <p className="text-xs text-muted-foreground">Juin 2025 · Maquette de démonstration</p>
        </div>
      </footer>
    </div>
  )
}
