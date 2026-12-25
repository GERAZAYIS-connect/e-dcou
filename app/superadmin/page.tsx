import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { db } from "@/lib/server/db"
import { SESSION_COOKIE, sessionDepuisJeton } from "@/lib/server/http"
import { espaceCompte } from "@/lib/types"
import { ConsoleSuperadmin } from "./console"

export default async function SuperadminPage() {
  const { user } = sessionDepuisJeton(db(), (await cookies()).get(SESSION_COOKIE)?.value)
  if (!user) redirect("/connexion?next=%2Fsuperadmin")
  if (user.role !== "SUPERADMIN" || user.enrolementMfaRequis) redirect(espaceCompte(user))
  return <ConsoleSuperadmin />
}
