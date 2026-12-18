"use client"

import { createResource, downloadText, mutate } from "./client/api"
import type { PaymentMethod, PaymentStoreState, TransactionRecord } from "./types"

export type { PaymentMethod, PaymentStatus, TransactionRecord, StudentPaymentProfile, PaymentStoreState } from "./types"

const resource = createResource<PaymentStoreState>("/paiements", {
  transactions: [],
  studentProfile: {
    dossierNumero: null,
    montantTotal: 0,
    montantPaye: 0,
    soldeRestant: 0,
    echeance: "—",
    chambreNumero: "—",
    chambreCite: "—",
  },
})

export function usePaymentStore() {
  const { data: state, loaded: isLoaded } = resource.use()

  /** Déclenche un paiement ; la promesse est rejetée avec le motif si l'opérateur refuse. */
  const processPayment = (paymentData: {
    moyenId: PaymentMethod
    telephone: string
    montant: number
    dossierNumero?: string
  }) => mutate<TransactionRecord>("/paiements", "POST", paymentData)

  /** Validation ou rejet par l'agent comptable d'un versement déclaré (guichet bancaire). */
  const decider = (ref: string, statut: "Confirmé" | "Échoué") =>
    mutate<TransactionRecord>(`/paiements/${ref}`, "PATCH", { statut })

  const exportTransactionsCSV = () => {
    const headers = [
      "Reference_Transaction", "Nom_Etudiant", "Matricule", "Moyen_Paiement", "Telephone", "Montant_FCFA",
      "Date", "Heure", "Statut", "Chambre", "Numero_Recu", "Code_Validation",
    ]
    const rows = state.transactions.map((t) =>
      [t.ref, t.nom, t.matricule, t.moyen, t.telephone || "N/A", String(t.montant), t.date, t.heure, t.statut, t.chambre || "N/A", t.recuNumero, t.codeValidation]
        .map((v) => `"${v}"`)
        .join(","),
    )
    const meta = [
      "# RÉPUBLIQUE DU CAMEROUN - UNIVERSITÉ DE YAOUNDÉ I",
      "# DIRECTION DU CENTRE DES OEUVRES UNIVERSITAIRES (DCOU)",
      "# JOURNAL OFFICIEL DES ENCAISSEMENTS ET PAIEMENTS MOBILE MONEY",
      `# Date d'exportation: ${new Date().toLocaleDateString("fr-FR")} à ${new Date().toLocaleTimeString("fr-FR")}`,
      `# Total général encaissé: ${stats.totalEncaisseFmt} FCFA`,
      `# Total transactions enregistrées: ${state.transactions.length}`,
    ]
    downloadText(
      `Journal_Encaissements_DCOU_${new Date().getFullYear()}.csv`,
      "﻿" + [...meta, headers.join(","), ...rows].join("\n"),
    )
  }

  const confirmed = state.transactions.filter((t) => t.statut === "Confirmé")
  const sum = (id?: PaymentMethod) =>
    confirmed.filter((t) => !id || t.moyenId === id).reduce((acc, t) => acc + t.montant, 0)
  const totalEncaisse = sum()
  const pct = (n: number) => (totalEncaisse > 0 ? Math.round((n / totalEncaisse) * 100) : 0)
  const mtnPercent = pct(sum("mtn"))
  const orangePercent = pct(sum("orange"))

  const stats = {
    totalEncaisse,
    totalEncaisseFmt: totalEncaisse.toLocaleString("fr-FR"),
    totalTransactions: state.transactions.length,
    successRate: state.transactions.length > 0 ? Math.round((confirmed.length / state.transactions.length) * 100) : 0,
    mtnPercent,
    orangePercent,
    banquePercent: totalEncaisse > 0 ? Math.max(0, 100 - mtnPercent - orangePercent) : 0,
    totalMtn: sum("mtn"),
    totalOrange: sum("orange"),
    totalBanque: sum("banque"),
  }

  return { ...state, isLoaded, stats, processPayment, decider, exportTransactionsCSV }
}
