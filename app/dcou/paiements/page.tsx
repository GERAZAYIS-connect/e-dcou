"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DcouShell } from "@/components/dcou-shell"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { usePaymentStore } from "@/lib/payment-store"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { formatRouteDate } from "../dossiers/route-i18n"
import {
  ArrowUpRight,
  Search,
  Download,
  Smartphone,
  CheckCircle2,
  Receipt,
  DollarSign,
} from "lucide-react"

const statutStyles: Record<string, string> = {
  Confirmé: "bg-brand/15 text-brand dark:text-brand border-brand/20",
  "En cours": "bg-foreground/15 text-foreground border-foreground/20",
  Échoué: "bg-destructive/10 text-destructive border-destructive/20",
}

export default function PaiementsPage() {
  const { t: tr, s, intl, locale } = useI18n()
  const { transactions, stats, exportTransactionsCSV, decider } = usePaymentStore()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedMoyen, setSelectedMoyen] = useState<string>("Tous")
  const [selectedStatus, setSelectedStatus] = useState<string>("Tous")
  const formatNumber = (n: number) => n.toLocaleString(tr("fr-FR", intl))
  const showDecisionError = (e: unknown) => {
    window.alert(errorMessage(e, locale))
  }

  // Filtrage des transactions
  const filteredTransactions = transactions.filter((t) => {
    const matchSearch =
      t.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.ref.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.matricule.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.recuNumero.toLowerCase().includes(searchTerm.toLowerCase())

    if (!matchSearch) return false

    if (selectedMoyen !== "Tous") {
      if (selectedMoyen === "MTN" && t.moyenId !== "mtn") return false
      if (selectedMoyen === "Orange" && t.moyenId !== "orange") return false
      if (selectedMoyen === "Banque" && t.moyenId !== "banque") return false
    }

    if (selectedStatus !== "Tous" && t.statut !== selectedStatus) return false

    return true
  })

  return (
    <DcouShell title={tr("Suivi des Encaissements & Recettes", "Payments and revenue tracking")} subtitle={tr("Transactions Mobile Money (MTN / Orange) et Guichet Bancaire", "Mobile Money (MTN / Orange) and bank counter transactions")}>
      {/* KPIs Grid */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4 mb-6">
        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">{tr("Total Encaissé", "Total collected")}</span>
            <DollarSign className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight lg:text-3xl text-brand">
            {formatNumber(stats.totalEncaisse)} <span className="text-xs font-normal text-muted-foreground">FCFA</span>
          </p>
          <div className="mt-2 flex items-center gap-1 text-xs text-brand">
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span className="font-medium">{stats.totalTransactions} {tr("transaction(s)", stats.totalTransactions === 1 ? "transaction" : "transactions")}</span>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">{tr("Volume Transactions", "Transaction count")}</span>
            <Receipt className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight lg:text-3xl text-foreground">
            {stats.totalTransactions}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{tr("Paiements enregistrés", "Payments recorded")}</p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">{tr("Taux de Succès", "Success rate")}</span>
            <CheckCircle2 className="h-4 w-4 text-foreground" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight lg:text-3xl text-foreground">
            {stats.successRate}%
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{tr("Transactions validées sans rejet", "Transactions confirmed without rejection")}</p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-4 lg:p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">{tr("Part Mobile Money", "Mobile Money share")}</span>
            <Smartphone className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight lg:text-3xl text-foreground">
            {stats.mtnPercent + stats.orangePercent}%
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{tr("Encaissements dématérialisés", "Digital payments collected")}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Colonne Principale : Grand Livre des Transactions */}
        <section className="flex flex-col gap-3 lg:col-span-2">
          {/* Toolbar de Recherche & Filtres */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border shadow-xs">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                aria-label={tr("Rechercher des transactions", "Search transactions")}
                placeholder={tr("Rechercher par référence, nom, matricule ou reçu...", "Search by reference, name, student ID or receipt...")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl bg-background pl-9 pr-3 py-1.5 text-xs outline-none border border-border focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                {["Tous", "MTN", "Orange", "Banque"].map((m) => (
                  <button
                    key={m}
                    onClick={() => setSelectedMoyen(m)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
                      selectedMoyen === m
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground border border-border"
                    }`}
                  >
                    {m === "Tous" ? tr("Tous", "All") : m === "Banque" ? tr("Banque", "Bank") : m}
                  </button>
                ))}
              </div>

              <button
                onClick={() => exportTransactionsCSV(locale)}
                aria-label={tr("Exporter CSV", "Export CSV")}
                className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 shadow-xs shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tr("Exporter CSV", "Export CSV")}</span>
              </button>
            </div>
          </div>

          {/* Tableau Desktop */}
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card lg:block shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground bg-secondary/30">
                  <th className="px-5 py-3.5 font-semibold">{tr("Étudiant / Réf", "Student / Ref.")}</th>
                  <th className="px-5 py-3.5 font-semibold">{tr("Opérateur", "Provider")}</th>
                  <th className="px-5 py-3.5 font-semibold">{tr("Montant", "Amount")}</th>
                  <th className="px-5 py-3.5 font-semibold">{tr("Date & Heure", "Date & time")}</th>
                  <th className="px-5 py-3.5 font-semibold">{tr("Statut", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((t) => (
                  <tr key={t.id} className="border-b border-border last:border-0 transition-colors hover:bg-accent/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <AvatarInitials initials={t.initiales} photoId={t.photoId} name={t.nom} size="sm" />
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground">{t.nom}</span>
                          <span className="text-xs text-muted-foreground font-mono">{t.ref} · {t.matricule}</span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-base">
                          {t.moyenId === "mtn" ? "🟡" : t.moyenId === "orange" ? "🟠" : "🏦"}
                        </span>
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground">{s(t.moyen)}</span>
                          <span className="text-[10px] text-muted-foreground">{t.telephone || tr("Virement", "Bank transfer")}</span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 font-bold text-foreground">
                      {formatNumber(t.montant)} FCFA
                    </td>

                    <td className="px-5 py-3.5 text-xs text-muted-foreground">
                      {formatRouteDate(t.date, intl)} {t.heure ? tr(`à ${t.heure}`, `at ${t.heure}`) : ""}
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <Badge className={`border text-xs ${statutStyles[t.statut]}`}>{s(t.statut)}</Badge>
                        {t.statut === "En cours" && (
                          <>
                            <button
                              onClick={() => decider(t.ref, "Confirmé").catch(showDecisionError)}
                              className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground"
                            >
                              {tr("Valider", "Confirm")}
                            </button>
                            <button
                              onClick={() => decider(t.ref, "Échoué").catch(showDecisionError)}
                              className="rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-accent"
                            >
                              {tr("Rejeter", "Reject")}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Liste Mobile */}
          <ul className="flex flex-col gap-2.5 lg:hidden">
            {filteredTransactions.map((t) => (
              <li key={t.id} className="flex flex-col rounded-2xl border border-border bg-card p-3.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <AvatarInitials initials={t.initiales} photoId={t.photoId} name={t.nom} size="sm" />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-foreground">{t.nom}</span>
                      <span className="text-xs text-muted-foreground font-mono">{t.ref}</span>
                    </div>
                  </div>
                  <Badge className={`border text-[10px] ${statutStyles[t.statut]}`}>{s(t.statut)}</Badge>
                </div>

                <div className="my-2 flex items-center justify-between border-t border-border/50 pt-2 text-xs">
                  <span className="font-semibold text-foreground">{s(t.moyen)}</span>
                  <span className="text-sm font-bold text-brand">{formatNumber(t.montant)} FCFA</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Colonne Latérale : Répartition par Opérateur & Sécurité */}
        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-xs">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground mb-4">
              {tr("Répartition par Opérateur", "Breakdown by provider")}
            </h3>

            <div className="space-y-4">
              {/* MTN Mobile Money */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span>🟡</span>
                    <span className="font-semibold text-foreground">MTN Mobile Money</span>
                  </div>
                  <span className="font-bold text-foreground">{stats.mtnPercent}%</span>
                </div>
                <Progress value={stats.mtnPercent} aria-label="MTN Mobile Money" className="h-2 bg-secondary" />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>{formatNumber(stats.totalMtn)} FCFA</span>
                  <span>{tr("Opérateur leader", "Leading provider")}</span>
                </div>
              </div>

              {/* Orange Money */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span>🟠</span>
                    <span className="font-semibold text-foreground">Orange Money</span>
                  </div>
                  <span className="font-bold text-foreground">{stats.orangePercent}%</span>
                </div>
                <Progress value={stats.orangePercent} aria-label="Orange Money" className="h-2 bg-secondary" />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>{formatNumber(stats.totalOrange)} FCFA</span>
                  <span>{tr("Validation instantanée", "Instant confirmation")}</span>
                </div>
              </div>

              {/* Virement Bancaire */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span>🏦</span>
                    <span className="font-semibold text-foreground">{tr("Virement & Guichet", "Bank transfer & counter payments")}</span>
                  </div>
                  <span className="font-bold text-foreground">{stats.banquePercent}%</span>
                </div>
                <Progress value={stats.banquePercent} aria-label={tr("Virement & Guichet", "Bank transfer & counter payments")} className="h-2 bg-secondary" />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>{formatNumber(stats.totalBanque)} FCFA</span>
                  <span>{tr("Banques partenaires UY1", "UY1 partner banks")}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Badge Sceau Numérique DCOU */}
          <section className="rounded-3xl border border-primary/20 bg-primary/5 p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-primary mb-1">
              <CheckCircle2 className="h-4 w-4" />
              <span>{tr("Réconciliation Automatisée", "Automated reconciliation")}</span>
            </div>
            <p className="text-muted-foreground text-[11px] leading-relaxed">
              {tr("Toutes les transactions MoMo et Orange Money sont certifiées par le Sceau Numérique DCOU et créditées immédiatement sur le dossier étudiant.", "All MoMo and Orange Money transactions are certified by the DCOU Digital Seal and credited immediately to the student's application.")}
            </p>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
