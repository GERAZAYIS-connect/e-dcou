import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { student, dossier, chambre, paiement, etudiantRenouvellement, etudiantActivites } from "@/lib/mock-data"
import {
  Check,
  Clock,
  FileText,
  DoorClosed,
  MapPin,
  Smartphone,
  ChevronRight,
  Bell,
  RefreshCw,
  CalendarDays,
  AlertTriangle,
} from "lucide-react"

export default function EtudiantPage() {
  const fmt = (n: number) => n.toLocaleString("fr-FR")
  const pct = Math.round((paiement.montantPaye / paiement.montantTotal) * 100)

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Espace étudiant" />

      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-5">
        {/* Identité */}
        <section className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">
            {student.initiales}
          </div>
          <div className="flex flex-1 flex-col">
            <p className="font-semibold tracking-tight">
              {student.prenom} {student.nom}
            </p>
            <p className="text-sm text-muted-foreground">
              {student.matricule} · {student.niveau}
            </p>
          </div>
          <button
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          >
            <Bell className="h-5 w-5" strokeWidth={1.75} />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-destructive" />
          </button>
        </section>

        {/* Carte dossier */}
        <section className="rounded-3xl bg-primary p-5 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider opacity-70">
              Dossier de logement
            </span>
            <Badge className="border-0 bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/15">
              {dossier.statutActuel}
            </Badge>
          </div>
          <p className="mt-3 font-mono text-lg tracking-tight">{dossier.numero}</p>
          <p className="mt-1 text-sm opacity-70">Déposé le {dossier.dateDepot}</p>
        </section>

        {/* Suivi de statut */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Suivi en temps réel
          </h2>
          <ol className="mt-4 flex flex-col">
            {dossier.etapes.map((etape, i) => {
              const isLast = i === dossier.etapes.length - 1
              return (
                <li key={etape.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        etape.done
                          ? "bg-primary text-primary-foreground"
                          : "border border-dashed border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {etape.done ? (
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                      ) : (
                        <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                      )}
                    </span>
                    {!isLast && (
                      <span
                        className={`my-1 w-px flex-1 ${etape.done ? "bg-primary" : "bg-border"}`}
                      />
                    )}
                  </div>
                  <div className={`flex flex-1 items-center justify-between ${isLast ? "" : "pb-4"}`}>
                    <span
                      className={`text-sm ${
                        etape.done ? "font-medium text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {etape.label}
                    </span>
                    <span className="text-xs text-muted-foreground">{etape.date}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        {/* Chambre attribuée */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <DoorClosed className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Chambre attribuée
            </h2>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{chambre.numero}</p>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>
              {chambre.cite} · {chambre.bloc} · {chambre.etage}
            </span>
          </div>
          <Separator className="my-4" />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Capacité</span>
            <span className="font-medium">{chambre.capacite} places</span>
          </div>
        </section>

        {/* Paiement */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Paiement des frais
            </h2>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tracking-tight">
              {fmt(paiement.montantPaye)}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {fmt(paiement.montantTotal)} {paiement.devise}
              </span>
            </span>
          </div>
          <Progress value={pct} className="mt-3 h-2" />
          <p className="mt-2 text-xs text-muted-foreground">
            Reste {fmt(paiement.montantTotal - paiement.montantPaye)} {paiement.devise} · échéance{" "}
            {paiement.echeance}
          </p>

          <div className="mt-4 flex flex-col gap-2">
            {paiement.historique.map((h, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-2xl bg-secondary px-4 py-3"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{h.moyen}</span>
                  <span className="text-xs text-muted-foreground">{h.date}</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-sm font-medium">
                    {fmt(h.montant)} {paiement.devise}
                  </span>
                  <span
                    className={`text-xs ${
                      h.statut === "Confirmé" ? "text-muted-foreground" : "text-foreground"
                    }`}
                  >
                    {h.statut}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <button className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
            Régler le solde
          </button>
        </section>

        {/* Pièces */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Pièces justificatives
            </h2>
          </div>
          <ul className="mt-3 flex flex-col">
            {dossier.pieces.map((p, i) => (
              <li key={p.nom}>
                {i > 0 && <Separator className="my-1" />}
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm">{p.nom}</span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {p.statut === "Validé" ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    ) : (
                      <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                    )}
                    {p.statut}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <button className="mt-3 flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent">
            Voir tout l&apos;historique du dossier
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </section>
        {/* Renouvellement */}
        <Link
          href="/etudiant/renouvellement"
          className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent"
        >
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              etudiantRenouvellement.statut === "En attente"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground"
            }`}
          >
            {etudiantRenouvellement.statut === "En attente" ? (
              <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <RefreshCw className="h-5 w-5" strokeWidth={1.75} />
            )}
          </div>
          <div className="flex flex-1 flex-col">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Renouvellement {etudiantRenouvellement.prochainePeriode}
            </p>
            <p className="font-semibold tracking-tight">
              {etudiantRenouvellement.statut === "En attente"
                ? "Action requise avant le " + etudiantRenouvellement.dateLimit
                : "Statut : " + etudiantRenouvellement.statut}
            </p>
            <p className="text-sm text-muted-foreground">
              Chambre {etudiantRenouvellement.chambre} · {etudiantRenouvellement.cite}
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        </Link>

        {/* Activités */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Activités à venir
            </h2>
          </div>
          <ul className="mt-3 flex flex-col">
            {etudiantActivites.filter((a) => a.statut !== "Passé").map((a, i) => (
              <li key={a.id}>
                {i > 0 && <Separator className="my-1" />}
                <div className="flex items-center justify-between py-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{a.titre}</span>
                    <span className="text-xs text-muted-foreground">
                      {a.date} · {a.heure}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      a.statut === "Ouvert"
                        ? "bg-primary text-primary-foreground"
                        : a.statut === "Annonce"
                        ? "bg-destructive/10 text-destructive"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {a.statut}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Link
            href="/etudiant/activites"
            className="mt-3 flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
          >
            Voir toutes les activités
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </section>
      </main>
    </div>
  )
}
