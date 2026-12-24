import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { EB_Garamond, Geist, Geist_Mono } from 'next/font/google'
import { PwaRegister } from '@/components/pwa-register'
import { getI18n } from '@/lib/i18n/server'
import { I18nProvider } from '@/lib/i18n/client'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const garamond = EB_Garamond({ variable: '--font-garamond', subsets: ['latin'], style: ['normal', 'italic'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const identite: Metadata = {
  generator: 'v0.app',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    ...identite,
    title: t('Cités universitaires UY1 – Logement étudiant', 'UY1 University Residences – Student Housing'),
    description: t("Demander une chambre en cité universitaire à l’Université de Yaoundé I, suivre son dossier et payer son loyer en ligne.", "Apply for a room at the University of Yaoundé I, track your application and pay your rent online."),
  }
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0d0d' },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const { locale } = await getI18n()
  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} ${garamond.variable} bg-background`}>
      <body className="font-sans antialiased">
        <I18nProvider locale={locale}>
          {children}
          <PwaRegister />
        </I18nProvider>
        {process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  )
}
