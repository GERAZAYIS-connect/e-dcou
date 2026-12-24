import Link from "next/link"
import { Compass } from "lucide-react"
import { getI18n } from "@/lib/i18n/server"
import { LanguageSwitch } from "@/components/shared/language-switch"

export default async function NotFound() {
  const { t } = await getI18n()
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <Compass className="h-7 w-7" strokeWidth={1.5} />
      </div>
      <h1 className="text-3xl">{t("Page introuvable", "Page not found")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {t("Cette adresse ne correspond à aucune page de la plateforme DCOU.", "This address does not match a page on the DCOU platform.")}
      </p>
      <Link
        href="/"
        className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        {t("Retour à l'accueil", "Back to home")}
      </Link>
      <LanguageSwitch />
    </div>
  )
}
