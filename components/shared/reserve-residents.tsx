"use client"

import Link from "next/link"
import { KeyRound } from "lucide-react"
import { MobileTopBar } from "@/components/mobile-frame"
import { useI18n } from "@/lib/i18n/client"

/** Écran affiché à l'étudiant qui n'a pas encore de chambre, sur les rubriques réservées aux résidents. */
export function ReserveResidents({ titre, quoi }: { titre: string; quoi: string }) {
  const { t } = useI18n()
  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={titre} />
      <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-14 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary">
          <KeyRound className="h-7 w-7 text-brand" strokeWidth={1.5} />
        </span>
        <h2 className="font-heading text-3xl font-medium leading-tight">{t("Réservé aux résidents", "For residents only")}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t(`${quoi} s'ouvre dès qu'une chambre vous est attribuée, comme le paiement du loyer.`, `${quoi} becomes available once you are assigned a room, just like rent payment.`)}
        </p>
        <Link href="/etudiant/dossier" className="mt-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground">
          {t("Voir où en est mon dossier", "Check my application status")}
        </Link>
      </main>
    </div>
  )
}
