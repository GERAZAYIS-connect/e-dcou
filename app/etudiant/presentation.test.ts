import { describe, expect, it } from "vitest"
import { creerI18n } from "../../lib/i18n"
import { dateEtudiant, evenementEtudiant, libelleEtudiant, messageEtudiant } from "./presentation"

const french = creerI18n("fr")
const english = creerI18n("en")

describe("student presentation", () => {
  it("preserves French dates and formats supported dates in English", () => {
    expect(dateEtudiant("06 févr. 2026", french.locale, french.intl)).toBe("06 févr. 2026")
    for (const date of ["06 févr. 2026", "06/02/2026", "2026-02-06"]) {
      expect(dateEtudiant(date, english.locale, english.intl)).toBe("6 Feb 2026")
    }
    expect(dateEtudiant("31/02/2026", english.locale, english.intl)).toBe("31/02/2026")
    expect(dateEtudiant(undefined, english.locale, english.intl)).toBe("—")
  })

  it("translates known labels while preserving French and unknown input", () => {
    expect(libelleEtudiant("Licence 1", english.t, english.s)).toBe("Bachelor's year 1")
    expect(libelleEtudiant("Acte de naissance", english.t, english.s)).toBe("Birth certificate")
    expect(libelleEtudiant("Licence 1", french.t, french.s)).toBe("Licence 1")
    expect(libelleEtudiant("Document personnel", english.t, english.s)).toBe("Document personnel")
    expect(libelleEtudiant("constructor", english.t, english.s)).toBe("constructor")
  })

  it("localizes known file errors and preserves unknown API details", () => {
    const raw = "La photo doit faire au moins 473 pixels de côté pour une impression 4 × 4 cm nette."
    expect(messageEtudiant(raw, english.t)).toBe("The photo must be at least 473 pixels on each side for a sharp 4 × 4 cm print.")
    expect(messageEtudiant(raw, french.t)).toBe(raw)
    expect(messageEtudiant("Information complémentaire.", english.t)).toBe("Information complémentaire.")
  })

  it("translates known history events without changing IDs or stored document names", () => {
    const raw = "Pièce « Acte de naissance » : Validé"
    expect(evenementEtudiant(raw, english.t, english.s)).toBe("Birth certificate: Verified")
    expect(evenementEtudiant(raw, french.t, french.s)).toBe(raw)
    expect(evenementEtudiant("Attribution de la chambre A-204", english.t, english.s)).toBe("Room A-204 assigned")
  })
})
