import { cookies } from "next/headers"
import { COOKIE_LANGUE, creerI18n, lireLangue } from "."

export async function getI18n() {
  return creerI18n(lireLangue((await cookies()).get(COOKIE_LANGUE)?.value))
}
