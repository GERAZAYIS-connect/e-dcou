"use client"

import { useState } from "react"
import Link from "next/link"
import { MobileTopBar } from "@/components/mobile-frame"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { useDossiersStore } from "@/lib/dossier-store"
import { useActivites, useInbox, useRenouvellements, useSession } from "@/lib/client/stores"
import {
  FileText,
  DoorClosed,
  MapPin,
  Smartphone,
  ChevronRight,
  Bell,
  RefreshCw,
  CalendarDays,
  AlertTriangle,
  Plus,
  Eye,
  LogOut,
  Scale,
  Wrench,
  Megaphone,
  HeartHandshake,
} from "lucide-react"
import { RoomCanvas3D } from "@/components/three/room-canvas"
import { StatusBadge } from "@/components/shared/status-badge"
import { TimelineTracker } from "@/components/shared/timeline-tracker"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { EmptyState } from "@/components/shared/empty-state"

const etapes = ["Soumis", "En examen", "Retenu", "Attribué"] as const

export default function EtudiantPage() {
  const { user, logout } = useSession()
  const { dossiers, isLoaded } = useDossiersStore()
  const inbox = useInbox()
  const { mien: renouvellement, periode, dateLimite } = useRenouvellements()
  const { activites } = useActivites()
  const [showNotifications, setShowNotifications] = useState(false)

  const dossier = dossiers[0] ?? null
  const fmt = (n: number) => n.toLocaleString("fr-FR")

  const ouvrirNotifications = () => {
    setShowNotifications(true)
    if (inbox.nonLues > 0) void inbox.marquerLues()
  }

  const rang = dossier ? etapes.indexOf(dossier.statut as (typeof etapes)[number]) : -1
  const aVenir = activites.filter((a) => a.statut === "Ouvert" || a.statut === "Annonce").slice(0, 3)

  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Espace étudiant" />

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        {/* Identité */}
        <section className="flex items-center gap-3">
          <AvatarInitials
            initials={user?.initiales ?? "…"}
            photoId={dossier?.photoId}
            name={user ? `${user.prenom} ${user.nom}` : undefined}
            size="lg"
            statusIndicator="online"
          />
          <div className="flex flex-1 flex-col">
            <p className="font-semibold tracking-tight">{user ? `${user.prenom} ${user.nom}` : "Chargement…"}</p>
            <p className="text-sm text-muted-foreground">
              {[user?.matricule, dossier?.niveau ?? user?.niveau].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button
            onClick={ouvrirNotifications}
            aria-label={`Notifications${inbox.nonLues ? ` (${inbox.nonLues} non lues)` : ""}`}
            className="relative flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-accent"
          >
            <Bell className="h-5 w-5" strokeWidth={1.75} />
            {inbox.nonLues > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
            )}
          </button>
          <button
            onClick={logout}
            aria-label="Se déconnecter"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <LogOut className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </section>

        {isLoaded && !dossier && (
          <EmptyState
            icon={FileText}
            title="Aucun dossier de logement"
            description="Vous n'avez pas encore déposé de demande pour cette campagne. Préparez votre fiche d'information signée et vos pièces justificatives."
            action={
              <Link
                href="/etudiant/demande"
                className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                Déposer une demande
              </Link>
            }
          />
        )}

        {dossier && (
          <>
            {/* Carte dossier */}
            <Link
              href="/etudiant/dossier"
              className="block rounded-3xl bg-primary p-5 text-primary-foreground shadow-md transition-opacity hover:opacity-95"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider opacity-70">
                  Dossier de logement UY1
                </span>
                <StatusBadge status={dossier.statut} showIcon />
              </div>
              <p className="mt-3 font-mono text-lg font-bold tracking-tight">{dossier.numero}</p>
              <p className="mt-1 text-sm opacity-70">Déposé le {dossier.date}</p>
              <div className="mt-3 flex items-center gap-1 text-xs opacity-75">
                <Eye className="h-3.5 w-3.5" strokeWidth={2} />
                Appuyez pour voir le détail complet
              </div>
            </Link>

            {/* Suivi de statut */}
            <section className="rounded-3xl border border-border bg-card p-5">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Suivi en temps réel
              </h2>
              {dossier.statut === "Refusé" ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-muted-foreground">
                    Votre dossier n&apos;a pas été retenu.{" "}
                    {dossier.recours
                      ? `Recours ${dossier.recours.statut.toLowerCase()}.`
                      : "Vous pouvez déposer un recours motivé."}
                  </p>
                  {!dossier.recours && (
                    <Link
                      href="/etudiant/recours"
                      className="flex items-center justify-center gap-2 rounded-full border border-border bg-secondary py-2.5 text-sm font-medium transition-colors hover:bg-accent"
                    >
                      <Scale className="h-4 w-4" strokeWidth={1.75} />
                      Déposer un recours
                    </Link>
                  )}
                </div>
              ) : (
                <TimelineTracker
                  steps={etapes.map((label, i) => ({ label, done: i <= rang, current: i === rang + 1 }))}
                />
              )}
            </section>

            {/* Chambre attribuée */}
            {dossier.chambre ? (
              <>
                <RoomCanvas3D
                  roomNumber={dossier.chambre.numero}
                  roomType={dossier.typeChambre === "Individuelle" ? "Individuelle" : "Commune"}
                  capacity={dossier.chambre.capacite ?? 2}
                  occupied={1}
                />
                <section className="rounded-3xl border border-border bg-card p-5">
                  <div className="flex items-center gap-2">
                    <DoorClosed className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                      Localisation sur le campus
                    </h2>
                  </div>
                  <p className="mt-3 text-xl font-semibold tracking-tight">{dossier.chambre.numero}</p>
                  <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>
                      {dossier.chambre.cite} · Bâtiment {dossier.chambre.batiment} · {dossier.chambre.niveau}
                    </span>
                  </div>
                  <Separator className="my-4" />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Capacité autorisée</span>
                    <span className="font-medium">{dossier.chambre.capacite ?? 2} places</span>
                  </div>
                </section>
              </>
            ) : (
              <section className="rounded-3xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <DoorClosed className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Chambre</h2>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  Aucune chambre attribuée pour le moment. Demande : chambre {dossier.typeChambre.toLowerCase()},{" "}
                  {dossier.cite}.
                </p>
              </section>
            )}

            {/* Paiement */}
            {dossier.paiement && dossier.chambre && (
              <section className="rounded-3xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Paiement des frais
                  </h2>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-2xl font-semibold tracking-tight">
                    {fmt(dossier.paiement.paye)}
                    <span className="text-base font-normal text-muted-foreground">
                      {" "}
                      / {fmt(dossier.paiement.total)} FCFA
                    </span>
                  </span>
                </div>
                <Progress
                  value={Math.round((dossier.paiement.paye / (dossier.paiement.total || 1)) * 100)}
                  className="mt-3 h-2"
                />
                {dossier.paiement.paye >= dossier.paiement.total ? (
                  <p className="mt-2 text-xs text-muted-foreground">Loyer intégralement réglé.</p>
                ) : (
                  <>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Reste {fmt(dossier.paiement.total - dossier.paiement.paye)} FCFA · échéance{" "}
                      {dossier.paiement.echeance}
                    </p>
                    <Link
                      href="/etudiant/paiement"
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                    >
                      Régler le solde
                    </Link>
                  </>
                )}
              </section>
            )}

            {/* Pièces justificatives */}
            <section className="rounded-3xl border border-border bg-card p-5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Pièces justificatives ({dossier.pieces.length})
                </h2>
              </div>
              <ul className="mt-3 flex flex-col">
                {dossier.pieces.map((p, i) => (
                  <li key={p.nom}>
                    {i > 0 && <Separator className="my-1" />}
                    <div className="flex items-center justify-between gap-3 py-2">
                      <span className="text-sm">{p.nom}</span>
                      <StatusBadge status={p.statut} size="sm" showIcon />
                    </div>
                  </li>
                ))}
              </ul>
              <Link
                href="/etudiant/dossier"
                className="mt-3 flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
              >
                Voir tout l&apos;historique du dossier
                <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </section>
          </>
        )}

        {/* Renouvellement */}
        {renouvellement && (
          <Link
            href="/etudiant/renouvellement"
            className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent"
          >
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                renouvellement.statut === "Validé"
                  ? "bg-secondary text-secondary-foreground"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              {renouvellement.statut === "Validé" ? (
                <RefreshCw className="h-5 w-5" strokeWidth={1.75} />
              ) : (
                <AlertTriangle className="h-5 w-5" strokeWidth={1.75} />
              )}
            </div>
            <div className="flex flex-1 flex-col">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Renouvellement {periode}
              </p>
              <p className="font-semibold tracking-tight">
                {renouvellement.statut === "Non répondu"
                  ? `Action requise avant le ${dateLimite}`
                  : `Statut : ${renouvellement.statut}`}
              </p>
              <p className="text-sm text-muted-foreground">
                Chambre {renouvellement.chambre} · {renouvellement.cite}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
          </Link>
        )}

        {/* Signaler une panne */}
        <Link
          href="/etudiant/signalement"
          className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <Wrench className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="flex flex-1 flex-col">
            <p className="font-semibold tracking-tight">Signaler une panne</p>
            <p className="text-sm text-muted-foreground">Fuite, électricité, serrure, Wi-Fi…</p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        </Link>

        {/* Vie de la cité */}
        <Link
          href="/etudiant/vie-cite"
          className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <Megaphone className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="flex flex-1 flex-col">
            <p className="font-semibold tracking-tight">Vie de la cité</p>
            <p className="text-sm text-muted-foreground">Délégués, nettoyage des week-ends, annonces</p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        </Link>

        {/* Services & vie résidentielle */}
        <Link
          href="/etudiant/services"
          className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-accent"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <HeartHandshake className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="flex flex-1 flex-col">
            <p className="font-semibold tracking-tight">Services & vie résidentielle</p>
            <p className="text-sm text-muted-foreground">Documents, colocation, incidents, accessibilité</p>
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
          {aVenir.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Aucune activité programmée.</p>
          ) : (
            <ul className="mt-3 flex flex-col">
              {aVenir.map((a, i) => (
                <li key={a.id}>
                  {i > 0 && <Separator className="my-1" />}
                  <div className="flex items-center justify-between gap-3 py-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{a.titre}</span>
                      <span className="text-xs text-muted-foreground">
                        {a.date} · {a.heure}
                      </span>
                    </div>
                    <StatusBadge status={a.inscrit ? "Validé" : a.statut} size="sm" />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/etudiant/activites"
            className="mt-3 flex w-full items-center justify-between rounded-2xl bg-secondary px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
          >
            Voir toutes les activités
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </section>
      </main>

      {/* Notifications */}
      <ModalDialog
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        title="Notifications"
        subtitle="Messages de la DCOU concernant votre logement"
      >
        {inbox.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Aucune notification pour le moment.</p>
        ) : (
          <ul className="flex flex-col gap-3 py-2">
            {inbox.items.map((n) => (
              <li
                key={n.id}
                className={`flex flex-col gap-0.5 rounded-2xl border p-3.5 ${
                  n.lu ? "border-border bg-card" : "border-primary/20 bg-primary/5"
                }`}
              >
                <span className="text-xs font-semibold">{n.titre}</span>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{n.message}</p>
                <span className="mt-1 text-[10px] text-muted-foreground/70">
                  {n.date} · {n.type}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ModalDialog>
    </div>
  )
}
