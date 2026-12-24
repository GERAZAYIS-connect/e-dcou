type CsvCell = string | number | boolean | null | undefined

const formulaStart = /^[\s\p{Cc}\p{Cf}]*[=+@−-]/u
const leadingControl = /^[\s\p{Cc}\p{Cf}]*[\t\r\n]/u

function encodeCell(value: CsvCell) {
  const text = String(value ?? "")
  // Only actual finite numbers bypass the text guard. Normalize for detection, not for display.
  const isNumber = typeof value === "number" && Number.isFinite(value)
  const needsTextPrefix = !isNumber && (leadingControl.test(text) || formulaStart.test(text.normalize("NFKC")))
  return `"${needsTextPrefix ? "'" : ""}${text.replace(/"/g, '""')}"`
}

export function encodeCsv(
  rows: readonly (readonly CsvCell[])[],
  { separator = ",", lineEnding = "\r\n" }: { separator?: "," | ";"; lineEnding?: "\r\n" | "\n" } = {},
) {
  return rows.map((row) => row.map(encodeCell).join(separator)).join(lineEnding)
}

/** For known amount columns whose API returns numbers as text. Never use on identifiers. */
export function csvAmount(value: string) {
  if (!/^-\d+(?:\.\d+)?$/.test(value)) return value
  const amount = Number(value)
  return Number.isFinite(amount) && String(amount) === value ? amount : value
}
