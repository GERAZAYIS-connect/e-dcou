"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { FicheLogement } from "@/components/shared/fiche-logement"
import { useDossiersStore } from "@/lib/dossier-store"
import { useCampagne, useSession } from "@/lib/client/stores"
import { peut } from "@/lib/types"
import { useI18n } from "@/lib/i18n/client"

/** Fiche de logement d'un dossier, pour les rôles qui consultent les dossiers. */
export default function FicheDossierPage() {
  const { t } = useI18n()
  const numero = decodeURIComponent(useParams().numero as string)
  const router = useRouter()
  const { user, loaded } = useSession()
  const { dossiers, isLoaded } = useDossiersStore()
  const campagne = useCampagne()
  const autorise = !!user && user.role !== "ETUDIANT" && peut(user.role, "dossiers")
  const dossier = dossiers.find((d) => d.numero === numero)

  useEffect(() => {
    if (!loaded) return
    if (!user) window.location.href = `/connexion?next=${encodeURIComponent(`/dcou/dossiers/${numero}/fiche`)}`
    else if (user.role === "ETUDIANT") router.replace("/etudiant")
    else if (!peut(user.role, "dossiers")) router.replace("/dcou")
  }, [loaded, user, router, numero])

  if (!loaded || !user || !autorise) {
    return (
      <div className="fiche-page min-h-dvh bg-neutral-100 print:bg-white">
        <p className="px-4 py-16 text-center text-sm text-neutral-600">
          {!loaded ? t("Chargement de la fiche…", "Loading the housing form…") : t("Accès non autorisé.", "Access denied.")}
        </p>
      </div>
    )
  }

  return (
    <div className="fiche-page min-h-dvh bg-neutral-100 print:bg-white">
      <Link href={`/dcou/dossiers/${numero}`} className="flex items-center gap-1 px-4 pt-4 text-sm font-medium text-neutral-600 hover:text-black print:hidden">
        <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
        {t(`Dossier ${numero}`, `Application ${numero}`)}
      </Link>
      {dossier && campagne ? (
        <FicheLogement dossier={dossier} tarifs={campagne.tarifs} />
      ) : (
        <p className="px-4 py-16 text-center text-sm text-neutral-600">{isLoaded && !dossier ? t("Dossier introuvable.", "Application not found.") : t("Chargement de la fiche…", "Loading the housing form…")}</p>
      )}
    </div>
  )
}
