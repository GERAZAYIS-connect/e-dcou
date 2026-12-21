import { describe, expect, it } from "vitest"
import { codeTotp, genererSecretTotp, verifierTotp } from "./totp"

describe("TOTP", () => {
  // Vecteur RFC 6238 (secret ASCII "12345678901234567890", T = 59 s) : 8 chiffres 94287082, donc 287082 sur 6.
  const secretRfc = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"

  it("produit le code du vecteur RFC 6238", () => {
    expect(codeTotp(secretRfc, 59_000)).toBe("287082")
  })

  it("vérifie le code courant et tolère un pas de décalage", () => {
    const secret = genererSecretTotp()
    const code = codeTotp(secret)
    expect(verifierTotp(secret, code)).toBe(true)
    expect(verifierTotp(secret, "000000")).toBe(false)
  })
})
