"use client"

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useSession } from "@/lib/client/stores"
import { espaceCompte } from "@/lib/types"

const parametres = "/dcou/parametres"

export default function DcouLayout({ children }: { children: ReactNode }) {
  const { user, loaded } = useSession()
  const pathname = usePathname()
  const router = useRouter()
  const acces = user && user.role !== "ETUDIANT" &&
    (pathname === parametres || (!user.enrolementMfaRequis && user.role !== "SUPERADMIN"))

  useEffect(() => {
    if (!loaded) return
    if (!user) window.location.href = `/connexion?next=${encodeURIComponent(pathname)}`
    else if (!acces) router.replace(espaceCompte(user))
  }, [loaded, user, pathname, router, acces])

  if (!loaded || !acces) return null

  return children
}
