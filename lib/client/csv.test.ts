import { describe, expect, it } from "vitest"
import { csvAmount, encodeCsv } from "./csv"

describe("encodeCsv", () => {
  it("quotes delimiters, line breaks and literal quotes without altering ordinary text", () => {
    expect(encodeCsv([
      ["Nom", "Note", "Réf."],
      ['Ndi, "A."', "ligne 1\r\nligne 2", "D-012"],
    ])).toBe('"Nom","Note","Réf."\r\n"Ndi, ""A.""","ligne 1\r\nligne 2","D-012"')
    expect(encodeCsv([["Ndi; A.", "  Yaoundé  "], [null, undefined]], { separator: ";", lineEnding: "\n" }))
      .toBe('"Ndi; A.";"  Yaoundé  "\n"";""')
  })

  it.each([
    "=1+1", "+237600000000", "-123", "@Nom", "\ttexte", "\rtexte", "\ntexte", " \ttexte",
    "  =1", "\u0000\u00a0+1", "\uFEFF@Nom", "\u200b-1", "＝1", "＋1", "－1", "＠Nom", "−1",
  ])("neutralizes formula-like or control-prefixed text %#", (value) => {
    expect(encodeCsv([[value]])).toBe(`"'${value}"`)
  })

  it("keeps a delimiter after a quote inside a single data cell", () => {
    expect(encodeCsv([['Note";=1+1', "Suite"]], { separator: ";" })).toBe('"Note"";=1+1";"Suite"')
    expect(encodeCsv([['Note",=1+1', "Suite"]])).toBe('"Note"",=1+1","Suite"')
  })

  it("preserves genuine numeric amounts without exempting arbitrary numeric-looking text", () => {
    expect(encodeCsv([[-1200, "-1200", csvAmount("-1200"), csvAmount("-3.5"), -Infinity]]))
      .toBe(`"-1200","'-1200","-1200","-3.5","'-Infinity"`)
    for (const value of ["-1+2", "-001", "-2\n", " -2", "-9007199254740993"]) {
      expect(csvAmount(value)).toBe(value)
      expect(encodeCsv([[csvAmount(value)]])).toBe(`"'${value}"`)
    }
  })
})
