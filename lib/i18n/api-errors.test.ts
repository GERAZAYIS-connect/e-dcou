import { afterEach, describe, expect, it, vi } from "vitest"
import { ApiError, api, errorMessage } from "../client/api"
import { translateApiError, unexpectedErrorMessage } from "./api-errors"

describe("API error translations", () => {
  it.each([
    ["Identifiant ou mot de passe incorrect.", "Incorrect username or password."],
    ["Trop de tentatives. Réessayez dans quelques minutes.", "Too many attempts. Try again in a few minutes."],
    ["Aucune configuration en cours ou elle a expiré. Recommencez la configuration.", "No setup is in progress, or it has expired. Start the setup again."],
    ["Un compte existe déjà avec cet email ou ce matricule.", "An account already exists with this email address or student ID."],
    ["Format non accepté (PDF, JPG, PNG, DOCX, XLSX).", "Unsupported file format (PDF, JPG, PNG, DOCX, XLSX)."],
    ["Lecture indisponible. Vous pouvez remplir les champs manuellement.", "Automatic document reading is unavailable. You can fill in the fields manually."],
    ["Votre rôle ne permet pas cette action.", "Your role does not allow this action."],
    ["Vous avez déjà un dossier en cours pour cette campagne.", "You already have an application in progress for this round."],
    ["Un agent ne peut pas valider son propre versement.", "Staff cannot confirm payments they recorded themselves."],
    ["Paiement refusé par l'opérateur : Solde insuffisant.", "Payment declined by the provider: insufficient funds."],
  ])("localizes %s only in English", (raw, translated) => {
    expect(translateApiError(raw, "en")).toBe(translated)
    expect(translateApiError(raw, "fr")).toBe(raw)
    expect(translateApiError(raw)).toBe(raw)
  })

  it.each([
    ["Erreur 502", "Error 502"],
    ["Champ requis : Mot de passe.", "Required field: Password."],
    ["Matricule : 20 caractères maximum.", "Student ID: 20 characters maximum."],
    ["Établissement invalide.", "Invalid value for Institution."],
    ["Montant doit être un entier entre 1000 et 1000000.", "Amount must be a whole number between 1000 and 1000000."],
    ["L'accès à la cité universitaire est réservé aux étudiants âgés de 17 à 29 ans.", "University housing is available to students aged 17 to 29."],
    ["La photo doit faire au moins 473 pixels de côté pour une impression 4 × 4 cm nette.", "The photo must be at least 473 pixels on each side for a sharp 4 × 4 cm print."],
    ["Dossier DCOU-26-0042 introuvable.", "Application DCOU-26-0042 not found."],
    ["Le dépôt est fermé : la campagne se déroule du 04 août 2026 au 02 sept. 2026.", "Applications are closed. This round runs from 04 Aug 2026 to 02 Sept 2026."],
    ["Fichier invalide pour « Reçu de M. Ébanda ».", "Invalid file for “Reçu de M. Ébanda”."],
    ["La pièce « Dossier de stage » est fournie en double.", "“Dossier de stage” was submitted more than once."],
    ["Pièces justificatives obligatoires manquantes : Acte de naissance, 02 photos 4×4.", "Missing required supporting documents: Birth certificate, Two 4 × 4 ID photos."],
    ["Un dossier « Attribué » ne peut pas passer à « Refusé ». Libérez d'abord la chambre.", "An application cannot move from “Assigned” to “Rejected”. Release the room first."],
    ["La chambre B-204 est complète.", "Room B-204 is full."],
    ["Ce numéro n'est pas un numéro Orange.", "This phone number is not on the Orange network."],
    ["Le montant dépasse le solde restant (12\u202f500 FCFA).", "The amount exceeds the remaining balance (12\u202f500 FCFA)."],
    ["Paiement refusé par l'opérateur : Prélèvement refusé (motif non communiqué).", "Payment declined by the provider: Prélèvement refusé (motif non communiqué)."],
  ])("preserves values in %s", (raw, translated) => {
    expect(translateApiError(raw, "en")).toBe(translated)
    expect(translateApiError(raw)).toBe(raw)
  })

  it.each([
    "  Veuillez vous connecter.  ",
    "Motif libre : adresse invalide.",
    "Champ requis : un commentaire libre.",
    "La photo doit faire au moins beaucoup de pixels de côté pour une impression 4 × 4 cm nette.",
    "Constructor",
    "constructor",
    "__proto__",
  ])("does not rewrite unrecognised text: %s", (raw) => {
    expect(translateApiError(raw, "en")).toBe(raw)
  })
})

describe("client API error display", () => {
  afterEach(() => vi.unstubAllGlobals())

  const mfaPrompt = /deux facteurs|vérification|two-factor|verification code/i

  it.each([
    "Code de vérification à deux facteurs requis.",
    "Code de vérification invalide.",
  ])("keeps the login MFA prompt working for %s", (raw) => {
    const error = new ApiError(raw, 401)
    const root = { lang: "fr" }
    vi.stubGlobal("document", { documentElement: root })
    expect(errorMessage(error)).toBe(raw)
    expect(errorMessage(error)).toMatch(mfaPrompt)

    root.lang = "en-GB"
    expect(errorMessage(error)).not.toBe(raw)
    expect(errorMessage(error)).toMatch(mfaPrompt)
    expect(errorMessage(error, "fr")).toBe(raw)
    expect(error.message).toBe(raw)
    expect(error.status).toBe(401)
    expect(errorMessage(new ApiError("Identifiant ou mot de passe incorrect.", 401))).not.toMatch(mfaPrompt)
  })

  it("defaults to French without a recognised document language and preserves ordinary Errors", () => {
    const raw = "Une erreur personnalisée."
    expect(errorMessage(null)).toBe(unexpectedErrorMessage)
    vi.stubGlobal("document", { documentElement: { lang: "unknown" } })
    expect(errorMessage(null)).toBe(unexpectedErrorMessage)
    vi.stubGlobal("document", { documentElement: { lang: "en" } })
    expect(errorMessage(null)).toBe("An unexpected error occurred.")
    expect(errorMessage(new ApiError(raw, 400))).toBe(raw)
    expect(errorMessage(new Error("Veuillez vous connecter."))).toBe("Veuillez vous connecter.")
  })

  it("preserves API errors, HTTP fallback messages and successful payloads", async () => {
    const raw = "Le mot de passe actuel est incorrect."
    const payload = { id: "f1", nom: "Photo d’identité.png", avertissement: "Lumière à vérifier." }
    vi.stubGlobal("document", { documentElement: { lang: "en" } })
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(Response.json({ error: raw }, { status: 403 }))
      .mockResolvedValueOnce(new Response("not JSON", { status: 502 }))
      .mockResolvedValueOnce(Response.json(payload)))

    const error: unknown = await api("/test").catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message: raw, status: 403 })
    expect(errorMessage(error)).toBe("The current password is incorrect.")

    const fallback: unknown = await api("/test").catch((e: unknown) => e)
    expect(fallback).toMatchObject({ message: "Erreur 502", status: 502 })
    expect(errorMessage(fallback)).toBe("Error 502")
    await expect(api("/test")).resolves.toEqual(payload)
  })
})
