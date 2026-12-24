import { describe, expect, it } from "vitest"
import { ageDansLimites, ageRevolu, parseDateNaissance } from "./age"

describe("âge d'accès à la cité", () => {
  it("lit les dates ISO et françaises", () => {
    expect(parseDateNaissance("2006-01-15")).toEqual({ y: 2006, m: 1, d: 15 })
    expect(parseDateNaissance("15/01/2006")).toEqual({ y: 2006, m: 1, d: 15 })
    expect(parseDateNaissance("31/02/2006")).toBeNull()
  })

  it("calcule l'âge révolu", () => {
    expect(ageRevolu("2006-12-24", "2026-12-24")).toBe(20)
    expect(ageRevolu("2006-12-25", "2026-12-24")).toBe(19)
    expect(ageRevolu("01/01/1990", "2026-12-24")).toBe(36)
  })

  it("applique les bornes inclusives", () => {
    expect(ageDansLimites(16, 16, 30)).toBe(true)
    expect(ageDansLimites(30, 16, 30)).toBe(true)
    expect(ageDansLimites(15, 16, 30)).toBe(false)
    expect(ageDansLimites(31, 16, 30)).toBe(false)
  })
})
