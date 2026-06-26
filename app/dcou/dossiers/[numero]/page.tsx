import Link from "next/link"
import { notFound } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { getDossierDetail } from "@/lib/mock-data"
import {
  ChevronLeft,
  Phone,
  Mail,
  Cake,
  GraduationCap,
  CalendarDays,
  BedDouble,
  FileCheck2,
  Clock,
  CheckCircle2,
  Circle,
  XCircle,
  Printer,
} from "lucide-react"

const statutStyles: Record<string, string> = {
  Attribué: "bg-primary text-primary-foreground",
  Retenu: "bg-secondary text-secondary-foreground",
  "En examen": "bg-secondary text-secondary-foreground",
  Soumis: "bg-secondary text-secondary-foreground",
  Refusé: "bg-destructive/10 text-destructive",
}

const pieceIcon = {
  Validé: { icon: CheckCircle2, cls: "text-primary" },
  "En attente": { icon: Circle, cls: "text-muted-foreground" },
  Refusé: { icon: XCircle, cls: "text-destructive" },
}

export default async function DossierDetailPage({
  params,
}: {
  params: Promise<{ numero: string }>
}) {
  const { numero } = await params
  const d = getDossierDetail(decodeURIComponent(numero))
  if (!d) notFound()

  const pctPaiement = Math.round((d.paiement.paye / d.paiement.total) * 100)

  const infos = [
    { icon: Phone, label: "Téléphone", value: d.telephone },
    { icon: Mail, label: "Email", value: d.email },
    { icon: Cake, label: "Date de naissance", value: d.dateNaissance },
    { icon: GraduationCap, label: "Filière", value: `${d.faculte} · ${d.niveau}` },
    { icon: CalendarDays, label: "Année académique", value: d.anneeAcademique },
  ]

  return (
    <DcouShell title={`Dossier ${d.numero}`} subtitle={`${d.nom} · ${d.matricule}`}>
      {/* Fil d'ariane + actions */}
      <div className="flex items-center justify-between">
        <Link
          href="/dcou/dossiers"
          className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          Tous les dossiers
        </Link>
        <button className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-accent">
          <Printer className="h-4 w-4" strokeWidth={1.75} />
          <span className="hidden sm:inline">Imprimer la fiche</span>
        </button>
      </div>

      {/* En-tête identité */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-secondary text-xl font-semibold text-secondary-foreground">
          {d.initiales}
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">{d.nom}</h2>
            <Badge className={`border-0 text-xs hover:opacity-100 ${statutStyles[d.statut]}`}>{d.statut}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {d.matricule} · Cité demandée : {d.cite} · Chambre {d.typeChambre.toLowerCase()}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Colonne principale */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {/* Informations */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Informations de l'étudiant
            </h3>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {infos.map((info) => (
                <div key={info.label} className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                    <info.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <dt className="text-xs text-muted-foreground">{info.label}</dt>
                    <dd className="truncate text-sm font-medium">{info.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          {/* Pièces justificatives */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
              Pièces justificatives
            </h3>
            <ul className="flex flex-col gap-2">
              {d.pieces.map((p) => {
                const { icon: Icon, cls } = pieceIcon[p.statut]
                return (
                  <li
                    key={p.nom}
                    className="flex items-center justify-between rounded-2xl border border-border px-4 py-3"
                  >
                    <span className="text-sm font-medium">{p.nom}</span>
                    <span className={`flex items-center gap-1.5 text-xs font-medium ${cls}`}>
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                      {p.statut}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Historique */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <Clock className="h-4 w-4" strokeWidth={1.75} />
              Historique du dossier
            </h3>
            <ol className="flex flex-col gap-4">
              {d.historique.map((h, i) => (
                <li key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="mt-1 h-2.5 w-2.5 rounded-full bg-primary" />
                    {i < d.historique.length - 1 ? <div className="w-px flex-1 bg-border" /> : null}
                  </div>
                  <div className="flex flex-col pb-1">
                    <span className="text-sm font-medium">{h.action}</span>
                    <span className="text-xs text-muted-foreground">{h.date}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Colonne latérale */}
        <div className="flex flex-col gap-4">
          {/* Chambre */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <BedDouble className="h-4 w-4" strokeWidth={1.75} />
              Hébergement
            </h3>
            {d.chambre ? (
              <div className="flex flex-col gap-3">
                <div className="rounded-2xl bg-secondary p-4 text-secondary-foreground">
                  <p className="text-2xl font-semibold tracking-tight">{d.chambre.numero}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.chambre.cite} · {d.chambre.batiment} · {d.chambre.niveau}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Type : chambre {d.typeChambre.toLowerCase()}
                </p>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                Aucune chambre attribuée pour le moment.
              </p>
            )}
          </section>

          {/* Paiement */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Paiement
            </h3>
            <div className="flex flex-col gap-3">
              <div className="flex items-end justify-between">
                <span className="text-2xl font-semibold tracking-tight">
                  {d.paiement.paye.toLocaleString("fr-FR")}
                </span>
                <span className="text-sm text-muted-foreground">
                  / {d.paiement.total.toLocaleString("fr-FR")} FCFA
                </span>
              </div>
              <Progress value={pctPaiement} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{pctPaiement}% réglé</span>
                <span>Échéance : {d.paiement.echeance}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
