"use client"

import { MobileTopBar } from "@/components/mobile-frame"
import { VieCitePanel } from "@/components/shared/vie-cite-panel"

export default function VieCiteEtudiantPage() {
  return (
    <div className="min-h-dvh bg-background pb-12">
      <MobileTopBar title="Vie de la cité" />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8">
        <VieCitePanel />
      </main>
    </div>
  )
}
