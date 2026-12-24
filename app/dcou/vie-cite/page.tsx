"use client"

import { DcouShell } from "@/components/dcou-shell"
import { VieCitePanel } from "@/components/shared/vie-cite-panel"
import { useI18n } from "@/lib/i18n/client"

export default function VieCiteAdminPage() {
  const { t } = useI18n()
  return (
    <DcouShell title={t("Vie des cités", "Residence Hall Life")} subtitle={t("Délégations étudiantes, nettoyage des week-ends et annonces", "Student representatives, weekend cleaning and announcements")}>
      <VieCitePanel />
    </DcouShell>
  )
}
