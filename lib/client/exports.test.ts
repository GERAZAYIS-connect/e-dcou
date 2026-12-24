import type { jsPDF, jsPDFOptions } from "jspdf"
import QRCode from "qrcode"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { exportDossiersToCsv } from "../dossier-store"
import { usePaymentStore } from "../payment-store"
import type { DossierRecord, PvDonnees, TransactionRecord } from "../types"
import { downloadText } from "./api"
import { ficheLogementPdf, pvPdf, recapitulatifPdf, recuPdf } from "./pdf"

const documents = vi.hoisted(() => [] as jsPDF[])
vi.mock("jspdf", async (importOriginal) => {
  const { jsPDF: Original } = await importOriginal<typeof import("jspdf")>()
  function observer(doc: jsPDF) {
    vi.spyOn(doc, "text")
    vi.spyOn(doc, "save").mockImplementation(() => doc)
    documents.push(doc)
  }
  return {
    jsPDF: class extends Original {
      constructor(options: jsPDFOptions) {
        super(options)
        observer(this)
      }
    },
  }
})

vi.mock("./api", () => ({
  createResource: (_path: string, initial: object) => ({
    use: () => ({ data: { ...initial, transactions: [transaction] }, loaded: true }),
  }),
  mutate: vi.fn(),
  downloadText: vi.fn(),
}))

const dossier: DossierRecord = {
  numero: "DOS-001", nom: "Ndi", prenom: "Élise", initiales: "ÉN", matricule: "000123",
  cite: "Cité du Plateau", typeChambre: "Commune", date: "19/11/2026", statut: "Soumis",
  pieces: [{ nom: "Carte Nationale d'Identité", statut: "Validé" }], historique: [],
  paiement: { total: 75000, paye: 12500, echeance: "01/12/2026" },
}

const transaction: TransactionRecord = {
  id: "1", ref: "REF-002", nom: "Ndi, Élise", initiales: "ÉN", matricule: "000123",
  moyen: "Virement bancaire", moyenId: "banque", telephone: "+237650000000",
  montant: 12500, date: "19/11/2026", heure: "15:31", statut: "Confirmé", motif: "Loyer",
  chambre: "A-001", recuNumero: "REC-003", codeValidation: "CODE-004",
}

const verification = { url: "https://example.test/verification?code=CODE-004", code: "CODE-004", signature: "0123456789abcdef".repeat(4) }
const texte = (doc: jsPDF) => vi.mocked(doc.text).mock.calls.flatMap(([value]) => value).join("\n")

beforeEach(() => {
  documents.length = 0
  vi.clearAllMocks()
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("No browser images in this test")))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("localized PDF exports", () => {
  it("defaults to French and localizes the English summary and legacy form fallback", async () => {
    await recapitulatifPdf(dossier)
    await ficheLogementPdf(dossier, { Commune: 75000, Individuelle: 100000 }, "en")
    const [fr, en] = documents
    expect(fr.save).toHaveBeenCalledWith("Dossier_DOS-001.pdf")
    expect(en.save).toHaveBeenCalledWith("Dossier_DOS-001.pdf")
    expect(texte(fr)).toContain("Récapitulatif du dossier de logement")
    expect(texte(fr)).toContain("12.500 FCFA")
    for (const mot of ["Housing application summary", "Supporting documents".toUpperCase(), "12,500 FCFA", "Ndi Élise", "000123", "19/11/2026", "Soumis", "Carte Nationale d'Identité", "Validé"]) {
      expect(texte(en)).toContain(mot)
    }
  })

  it("keeps the legal terms and signature in French on one A4 page", async () => {
    const fiche = {
      sexe: "FÉMININ", residenceActuelle: "Yaoundé", nationalite: "Cameroun", regionOrigine: "Centre",
      departementOrigine: "Mfoundi", filiere: "Sciences", classeReprise: "", dejaHabite: true,
      premiereAnnee: "2025-2026", derniereAnnee: "2025-2026", nomPere: "", professionPere: "",
      nomMere: "", professionMere: "", correspondant: "", telephoneCorrespondant: "", villeCorrespondant: "",
      sport: true, art: false, engagementLe: "19/11/2026",
    } as const
    await ficheLogementPdf({ ...dossier, fiche, ordre: 7 }, { Commune: 75000, Individuelle: 100000 }, "en")
    const doc = documents.at(-1)!
    expect(doc.save).toHaveBeenCalledWith("Fiche_logement_DOS-001.pdf")
    expect(doc.getNumberOfPages()).toBe(1)
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(210)
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(297)
    for (const mot of ["Sequence number: 7", "ACADEMIC HISTORY", "YES", "Official wording in French", "Je déclare sur l'honneur", "LU ET APPROUVÉ", "Engagement accepté en ligne le 19/11/2026"]) {
      expect(texte(doc)).toContain(mot)
    }
  })

  it("retains receipt verification inputs and the original reference", async () => {
    const qr = vi.spyOn(QRCode, "toDataURL")
    await recuPdf({ reference: "REC-003", titre: "Official digital receipt", lignes: [["Beneficiary", "Ndi Élise"]], montant: 12500, reste: 62500, verification }, "en")
    const [doc] = documents
    expect(doc.save).toHaveBeenCalledWith("Recu_REC-003.pdf")
    expect(qr).toHaveBeenCalledWith(verification.url, expect.anything())
    for (const mot of ["Receipt reference", "REC-003", "12,500 FCFA", "Balance due", "Digitally signed document", verification.code, verification.signature.slice(0, 32)]) {
      expect(texte(doc)).toContain(mot)
    }
  })

  it("localizes the minutes layout without changing signed values or verification data", async () => {
    const pv: PvDonnees = {
      type: "PV", session: {
        id: "SES-004", titre: "Session de novembre", date: "19/11/2026", heure: "15:31",
        statut: "Clôturée", quorum: true, membresPresents: 2, membresTotaux: 3,
      },
      membres: [{ nom: "A. Ndi", role: "Président", presence: "Présent" }],
      dossiers: [{
        numero: "DOS-001", nom: "Ndi Élise", matricule: "000123", faculte: "Faculté des Sciences",
        score: 85, statut: "Retenu", chambre: null,
        votes: [{ membre: "A. Ndi", role: "Président", decision: "Retenu", note: 4, commentaire: "À revoir en séance" }],
      }],
    }
    const signature = { code: verification.code, signature: verification.signature, verificationUrl: verification.url }
    const original = structuredClone(pv)
    const qr = vi.spyOn(QRCode, "toDataURL")
    await pvPdf(pv, signature, "en")
    const [doc] = documents
    expect(doc.save).toHaveBeenCalledWith("PV_Commission_SES-004.pdf")
    expect(pv).toEqual(original)
    expect(qr).toHaveBeenCalledWith(verification.url, expect.anything())
    for (const mot of ["Minutes of the Housing Allocation Committee", "COMMITTEE MEMBERS", "Committee status", "Session de novembre", "Clôturée", "A. Ndi (Président)", "Retenu · 4/5 · À revoir en séance", verification.code]) {
      expect(texte(doc)).toContain(mot)
    }
  })
})

describe("localized CSV exports", () => {
  it("localizes dossier headers but preserves the filename, format and rows", () => {
    exportDossiersToCsv([dossier])
    exportDossiersToCsv([dossier], "en")
    const [[frName, fr], [enName, en]] = vi.mocked(downloadText).mock.calls
    expect(frName).toMatch(/^registre_dossiers_dcou_\d{4}-\d{2}-\d{2}\.csv$/)
    expect(enName).toBe(frName)
    expect(fr).toMatch(/^\ufeff"N° Dossier";"Nom complet";/)
    expect(en).toMatch(/^\ufeff"Application Number";"Full Name";/)
    expect(en.split("\r\n")[1]).toBe(fr.split("\r\n")[1])
    expect(en.split("\r\n")[1]).toBe('"DOS-001";"Ndi Élise";"000123";"Cité du Plateau";"Commune";"19/11/2026";"Soumis";"Aucune"')
  })

  it("localizes the payment journal metadata and headings but not transactions", () => {
    const { exportTransactionsCSV } = usePaymentStore()
    exportTransactionsCSV()
    exportTransactionsCSV("en")
    const [[frName, fr], [enName, en]] = vi.mocked(downloadText).mock.calls
    expect(frName).toMatch(/^Journal_Encaissements_DCOU_\d{4}\.csv$/)
    expect(enName).toBe(frName)
    expect(fr).toMatch(/^\ufeff# RÉPUBLIQUE DU CAMEROUN/)
    expect(en).toMatch(/^\ufeff# REPUBLIC OF CAMEROON/)
    expect(fr).toContain('"Reference_Transaction","Nom_Etudiant"')
    expect(en).toContain('"Transaction_Reference","Student_Name"')
    expect(en).toContain("# Total collected: 12,500 FCFA")
    expect(en.split("\n").at(-1)).toBe(fr.split("\n").at(-1))
    expect(en.split("\n").at(-1)).toBe(`"REF-002","Ndi, Élise","000123","Virement bancaire","'+237650000000","12500","19/11/2026","15:31","Confirmé","A-001","REC-003","CODE-004"`)
  })
})
