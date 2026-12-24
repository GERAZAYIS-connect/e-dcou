"use client"

import { useI18n } from "@/lib/i18n/client"

import { MobileTopBar } from "@/components/mobile-frame"
import { VieCitePanel } from "@/components/shared/vie-cite-panel"

export default function VieCiteEtudiantPage() {
  const { t } = useI18n()
  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title={t("Vie de la cité", "Residence life")} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <VieCitePanel />
      </main>
    </div>
  )
}
