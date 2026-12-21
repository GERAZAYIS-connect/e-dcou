import Link from "next/link"
import { ChevronLeft } from "lucide-react"

const sections: { id: string; titre: string; texte: string[]; liste?: string[] }[] = [
  {
    id: "produit",
    titre: "Produit",
    texte: [
      "La plateforme numérique des cités universitaires de l'Université de Yaoundé I centralise le dépôt des demandes de logement, l'instruction des dossiers, la délibération de la commission, l'attribution des chambres, les paiements et la vie de la cité.",
      "Elle sert les étudiants, les concierges, la commission d'attribution, le service comptable, les gestionnaires et l'administration de la DCOU.",
    ],
  },
  {
    id: "tarifs",
    titre: "Tarifs",
    texte: [
      "Les loyers annuels des chambres collectives et individuelles, caution comprise, sont affichés sur la page d'accueil et dans votre espace étudiant. Ils sont fixés par la DCOU et peuvent varier selon la campagne.",
    ],
  },
  {
    id: "integrations",
    titre: "Intégrations",
    texte: [
      "Les paiements Mobile Money (MTN MoMo, Orange Money), l'envoi SMS/email et la lecture OCR de la fiche de logement passent par des interfaces dédiées. Les pilotes fournis aujourd'hui sont des simulations : les fournisseurs réels peuvent être branchés sans modifier le reste de l'application.",
    ],
  },
  {
    id: "blog",
    titre: "Blog",
    texte: [
      "Le blog institutionnel n'est pas encore ouvert. Les informations utiles et les annonces de cité sont publiées dans l'espace étudiant et par les délégués de bâtiment.",
    ],
  },
  {
    id: "nouveautes",
    titre: "Nouveautés",
    texte: [
      "Dernières évolutions de la plateforme :",
    ],
    liste: [
      "Reçus et procès-verbaux signés avec QR code de vérification.",
      "États des lieux d'entrée et de sortie signés par l'étudiant et l'agent.",
      "Double authentification TOTP et limitation de débit persistante.",
      "Chiffrement au repos des pièces jointes.",
      "Délégations étudiantes : délégué de bâtiment et chef de palier.",
      "Planning obligatoire de nettoyage des week-ends et annonces de cité.",
      "Maquette 3D étendue aux bâtiments créés hors catalogue initial.",
    ],
  },
  {
    id: "entreprise",
    titre: "Entreprise",
    texte: [
      "La Direction du Centre des Œuvres Universitaires (DCOU) est un service de l'Université de Yaoundé I. Elle gère les cités universitaires et les œuvres sociales destinées aux étudiants.",
    ],
  },
  {
    id: "a-propos",
    titre: "À propos",
    texte: [
      "Cette plateforme a été conçue pour rendre les démarches de logement plus lisibles, traçables et équitables : un dossier unique, des décisions motivées, des paiements vérifiables et une gestion de proximité assurée par les concierges et les délégués étudiants.",
    ],
  },
  {
    id: "carrieres",
    titre: "Carrières",
    texte: [
      "Les recrutements de la DCOU et de l'Université de Yaoundé I relèvent des procédures officielles de l'établissement. Aucune offre n'est publiée sur cette page pour le moment.",
    ],
  },
  {
    id: "contact",
    titre: "Contact",
    texte: [
      "Université de Yaoundé I, campus de Ngoa-Ekellé, Yaoundé, Cameroun.",
      "Pour une question sur votre dossier, votre chambre ou votre paiement, adressez-vous d'abord au concierge de votre bâtiment ou au service DCOU compétent.",
    ],
  },
  {
    id: "securite",
    titre: "Sécurité",
    texte: [
      "Les comptes utilisent des mots de passe hachés (scrypt), des sessions en base avec cookie httpOnly, un contrôle d'accès par rôle, une protection CSRF, une limitation de débit persistante et une double authentification TOTP facultative.",
      "Les webhooks de paiement sont signés en HMAC-SHA256 avec horodatage, les reçus et PV sont signés, et les fichiers téléversés sont chiffrés au repos (AES-256-GCM).",
    ],
  },
]

export default function InformationsPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-4">
          <Link href="/" className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ChevronLeft className="h-4 w-4" />
            Accueil
          </Link>
          <span className="font-heading text-xl">Cités UY1 · Informations</span>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Sommaire" className="flex flex-wrap gap-2 lg:sticky lg:top-24 lg:h-fit lg:flex-col">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
              {s.titre}
            </a>
          ))}
        </nav>
        <main className="flex flex-col gap-10">
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h1 className="font-heading text-3xl font-medium">{s.titre}</h1>
              <div className="mt-3 flex flex-col gap-3 text-[15px] leading-relaxed text-muted-foreground">
                {s.texte.map((p) => <p key={p}>{p}</p>)}
                {s.liste && (
                  <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-5">
                    {s.liste.map((x) => <li key={x}>{x}</li>)}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </main>
      </div>
    </div>
  )
}
