"use client"

import { createContext, useContext, useMemo, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { COOKIE_LANGUE, creerI18n, type Locale } from "."

const I18nContext = createContext({ ...creerI18n("fr"), changerLangue: (_locale: Locale) => {} })

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [choix, setChoix] = useState(locale)
  const router = useRouter()
  const value = useMemo(() => ({
    ...creerI18n(choix),
    changerLangue(nouvelleLangue: Locale) {
      if (nouvelleLangue === choix) return
      document.cookie = `${COOKIE_LANGUE}=${nouvelleLangue}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`
      document.documentElement.lang = nouvelleLangue
      setChoix(nouvelleLangue)
      router.refresh()
    },
  }), [choix, router])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  return useContext(I18nContext)
}
