import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { etudiantRenouvellement, student, chambre } from "@/lib/mock-data"
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  ChevronRight,
  AlertTriangle,
} from "lucide-react"

const statutStyles: Record<string, { badge: string; icon: React.ElementType; label: string }> = {
  Validé: { badge: "bg-primary text-primary-foreground", icon: CheckCircle2, label: "Votre renouvellement est validé !" },
  "En attente": { badge: "bg-secondary text-secondary-foreground", icon: Clock, label: "En attente de votre confirmation" },
  Refusé: { badge: "bg-destructive/10 text-destructive", icon: XCircle, label: "Renouvellement refusé" },
  "Non répondu": { badge: "bg-destructive/10 text-destructive", icon: AlertTriangle, label: "Délai dépassé — aucune réponse reçue" },
}

const etapes = [
  { label: "Notification envoyée", done: true, date: "01 oct." },
  { label: "Formulaire complété", done: false, date: "—" },
  { label: "Validation automatique", done: false, date: "—" },
  { label: "Confirmation définitive", done: false, date: "—" },
]

export default function EtudiantRenouvellementPage() {
  const r = etudiantRenouvellement
  const config = statutStyles[r.statut]
  const Icon = config.icon

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Renouvellement" />

      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
        {/* Carte statut */}
        <section className="rounded-3xl bg-primary p-5 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider opacity-70">
              Renouvellement {r.prochainePeriode}
            </span>
            <Badge className="border-0 bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/15">
              {r.statut}
            </Badge>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Icon className="h-8 w-8 opacity-90" strokeWidth={1.5} />
            <p className="text-lg font-semibold leading-snug">{config.label}</p>
          </div>
          <p className="mt-3 text-sm opacity-70">Échéance : {r.dateLimit}</p>
        </section>

        {/* Chambre actuelle */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Chambre à renouveler
            </h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{r.chambre}</p>
          <p className="mt-1 text-sm text-muted-foreground">{r.cite}</p>
          <Separator className="my-4" />
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Dette de loyer</span>
              <span className={`font-medium ${r.detteLoyer ? "text-destructive" : "text-foreground"}`}>
                {r.detteLoyer ? "Oui — solde à régulariser" : "Aucune"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Réinscription UY1</span>
              <span className={`font-medium ${r.reinscrit ? "text-foreground" : "text-destructive"}`}>
                {r.reinscrit ? "Confirmée" : "Non confirmée"}
              </span>
            </div>
          </div>
        </section>

        {/* Suivi des étapes */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Étapes du renouvellement
          </h2>
          <ol className="mt-4 flex flex-col">
            {etapes.map((e, i) => {
              const isLast = i === etapes.length - 1
              return (
                <li key={e.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        e.done
                          ? "bg-primary text-primary-foreground"
                          : "border border-dashed border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {e.done ? (
                        <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
                      ) : (
                        <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                      )}
                    </span>
                    {!isLast && (
                      <span className={`my-1 w-px flex-1 ${e.done ? "bg-primary" : "bg-border"}`} />
                    )}
                  </div>
                  <div className={`flex flex-1 items-center justify-between ${isLast ? "" : "pb-4"}`}>
                    <span className={`text-sm ${e.done ? "font-medium text-foreground" : "text-muted-foreground"}`}>
                      {e.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{e.date}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* Action principale */}
        {r.statut === "En attente" && (
          <button className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
            <RefreshCw className="h-4 w-4" strokeWidth={2} />
            Confirmer mon renouvellement
          </button>
        )}

        <Link
          href="/etudiant"
          className="flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
        >
          Retour à mon espace
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </main>
    </div>
  )
}
