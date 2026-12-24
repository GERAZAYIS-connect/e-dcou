"use client"

import { createResource, downloadText, mutate } from "./client/api"
import { encodeCsv } from "./client/csv"
import { creerI18n, type Locale } from "./i18n"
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

  const exportTransactionsCSV = (locale: Locale = "fr") => {
    const { t, intl } = creerI18n(locale)
    const format = t("fr-FR", intl)
    const maintenant = new Date()
    const headers = [
      t("Reference_Transaction", "Transaction_Reference"), t("Nom_Etudiant", "Student_Name"),
      t("Matricule", "Student_ID"), t("Moyen_Paiement", "Payment_Method"), t("Telephone", "Phone"),
      t("Montant_FCFA", "Amount_FCFA"), "Date", t("Heure", "Time"), t("Statut", "Status"),
      t("Chambre", "Room"), t("Numero_Recu", "Receipt_Number"), t("Code_Validation", "Verification_Code"),
    ]
    const rows = state.transactions.map((t) =>
      [t.ref, t.nom, t.matricule, t.moyen, t.telephone || "N/A", t.montant, t.date, t.heure, t.statut, t.chambre || "N/A", t.recuNumero, t.codeValidation],
    )
    const meta = [
      t("# RÉPUBLIQUE DU CAMEROUN - UNIVERSITÉ DE YAOUNDÉ I", "# REPUBLIC OF CAMEROON - UNIVERSITY OF YAOUNDÉ I"),
      t("# DIRECTION DU CENTRE DES OEUVRES UNIVERSITAIRES (DCOU)", "# UNIVERSITY STUDENT SERVICES DIRECTORATE (DCOU)"),
      t("# JOURNAL OFFICIEL DES ENCAISSEMENTS ET PAIEMENTS MOBILE MONEY", "# OFFICIAL COLLECTIONS AND MOBILE MONEY PAYMENTS JOURNAL"),
      `# ${t("Date d'exportation:", "Exported on:")} ${maintenant.toLocaleDateString(format)} ${t("à", "at")} ${maintenant.toLocaleTimeString(format)}`,
      `# ${t("Total général encaissé:", "Total collected:")} ${totalEncaisse.toLocaleString(format)} FCFA`,
      `# ${t("Total transactions enregistrées:", "Total recorded transactions:")} ${state.transactions.length}`,
    ]
    downloadText(
      `Journal_Encaissements_DCOU_${maintenant.getFullYear()}.csv`,
      "\ufeff" + meta.join("\n") + "\n" + encodeCsv([headers, ...rows], { lineEnding: "\n" }),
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
