const shortFrenchMonths = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]

export type BilingualText = readonly [fr: string, en: string]

export function formatRouteDate(value: string, intl: string): string {
  if (intl !== "en-GB") return value

  // The API exposes both preformatted fr-FR dates and ISO dates without a time.
  const french = /^(\d{1,2})\s+(\S+)\s+(\d{4})$/.exec(value)
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const parts = iso
    ? [Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])]
    : french && [Number(french[3]), shortFrenchMonths.indexOf(french[2]), Number(french[1])]
  if (!parts) return value

  const [year, month, day] = parts
  if (year < 1000 || month < 0 || month > 11 || day < 1 || day > 31) return value
  const date = new Date(Date.UTC(year, month, day))
  if (date.getUTCDate() !== day) return value
  return date.toLocaleDateString(intl, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
}
