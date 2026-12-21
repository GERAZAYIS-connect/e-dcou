"use client"

import { DcouShell } from "@/components/dcou-shell"
import { VieCitePanel } from "@/components/shared/vie-cite-panel"

export default function VieCiteAdminPage() {
  return (
    <DcouShell title="Vie des cités" subtitle="Délégations étudiantes, nettoyage des week-ends et annonces">
      <VieCitePanel />
    </DcouShell>
  )
}
