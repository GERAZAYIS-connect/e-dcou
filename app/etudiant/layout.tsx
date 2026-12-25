"use client"

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useSession } from "@/lib/client/stores"
import { espaceCompte } from "@/lib/types"

// L'espace étudiant est réservé aux comptes étudiants ; le padding bas dégage la barre d'onglets fixe,
// tandis que le padding gauche réserve la barre latérale desktop (annulé à l'impression).
export default function EtudiantLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, loaded } = useSession()

  useEffect(() => {
    if (!loaded) return
    if (!user) window.location.href = `/connexion?next=${encodeURIComponent(pathname)}`
    else if (user.role !== "ETUDIANT") router.replace(espaceCompte(user))
  }, [loaded, user, router, pathname])

  if (!loaded || user?.role !== "ETUDIANT") return null

  return <div className="min-h-dvh pb-10 print:pb-0 lg:pb-0 lg:pl-64 print:pl-0">{children}</div>
}
