"use client"

import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { MobileTopBar } from "@/components/mobile-frame"
import { FicheLogement } from "@/components/shared/fiche-logement"
import { useDossiersStore } from "@/lib/dossier-store"
import { useCampagne } from "@/lib/client/stores"

export default function FichePage() {
  const { dossiers, isLoaded } = useDossiersStore()
  const campagne = useCampagne()
  const dossier = dossiers[0]

  return (
    <div className="fiche-page min-h-dvh bg-neutral-100 print:bg-white">
      <MobileTopBar title="Ma fiche de logement" />
      <Link href="/etudiant/dossier" className="flex items-center gap-1 px-4 pt-4 text-sm font-medium text-neutral-600 hover:text-black print:hidden">
        <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
        Mon dossier
      </Link>
      {dossier && campagne ? (
        <FicheLogement dossier={dossier} tarifs={campagne.tarifs} />
      ) : (
        <p className="px-4 py-16 text-center text-sm text-neutral-600">
          {isLoaded && !dossier ? "Vous n'avez pas encore déposé de demande de chambre." : "Chargement de la fiche…"}
        </p>
      )}
    </div>
  )
}
