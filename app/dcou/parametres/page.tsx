"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { DcouShell } from "@/components/dcou-shell"
import { useAudit, useChambres, useParametres, useSession, activer2fa, configurer2fa, desactiver2fa } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { QrCode } from "@/components/shared/qr-code"
import { Field, inputClass, PrimaryButton, Toggle } from "@/components/shared/form"
import { Mail, LogOut, Plus, ScrollText, ShieldCheck } from "lucide-react"
import { espaceCompte, roleLabels, type Parametres } from "@/lib/types"

const optionsLibelles = [
  { cle: "paiementMomo", titre: ["Paiement Mobile Money", "Mobile Money payments"], description: ["Simulation de développement. En production, un connecteur opérateur est nécessaire.", "Development simulation. A provider integration is required in production."] },
  { cle: "validationOcr", titre: ["Lecture automatique de la fiche", "Automatic form reading"], description: ["Lecture d’images en français sur le serveur, avec confirmation par l’étudiant.", "The server reads French-language images and asks the student to confirm the result."] },
  { cle: "notificationsSms", titre: ["Notifications SMS", "SMS notifications"], description: ["Doubler les notifications de statut par SMS", "Also send status notifications by SMS"] },
  { cle: "maquette3d", titre: ["Maquette 3D du campus", "3D campus model"], description: ["Afficher la vue 3D des bâtiments sur l'accueil public, le tableau de bord et le registre des chambres", "Show the 3D building view on the public homepage, dashboard and room register"] },
] as const

const confirmationVide = { motDePasseActuel: "", codeActuel: "" }

function ChampTotp({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <input
        required
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className={inputClass}
      />
    </Field>
  )
}

export default function ParametresPage() {
  const { t, s, intl } = useI18n()
  const { user, logout, updateProfil } = useSession()
  const activationRequise = user?.enrolementMfaRequis === true
  // La configuration et le journal d'audit ne concernent que l'administrateur.
  const admin = user?.role === "ADMIN" && !activationRequise
  const mfaObligatoire = user?.role === "SUPERADMIN" || (!!user && user.role !== "ETUDIANT" && process.env.NODE_ENV === "production")
  const { parametres, enregistrer } = useParametres(admin)
  const { cites, batiments, creerBatiment, modifierBatiment, supprimerBatiment, renommerCite, creerCite, supprimerCite } = useChambres(admin)
  const [onglet, setOnglet] = useState<"general" | "residences" | "audit">("general")
  const [nouvelleCite, setNouvelleCite] = useState("")
  const [nouvelEtab, setNouvelEtab] = useState("")
  const [nouveauBat, setNouveauBat] = useState({ code: "", cite: "", type: "Commune", niveaux: 3, chambresParNiveau: 10 })
  const audit = useAudit(admin)

  const [brouillon, setBrouillon] = useState<Parametres | null>(null)
  const [profil, setProfil] = useState<{
    nom: string; prenom: string; telephone: string; motDePasse: string; motDePasseActuel: string; codeActuel: string
  } | null>(null)
  const [action2fa, setAction2fa] = useState<"configurer" | "desactiver" | null>(null)
  const [confirmation, setConfirmation] = useState(confirmationVide)
  const [deuxFa, setDeuxFa] = useState<{ secret: string; otpauthUrl: string } | null>(null)
  const [code2fa, setCode2fa] = useState("")
  const [enCours, setEnCours] = useState(false)
  const [retour, setRetour] = useState<{ type: "success" | "error" | "info"; message: string; detail?: string } | null>(null)

  useEffect(() => {
    if (parametres) setBrouillon((b) => b ?? parametres)
  }, [parametres])

  const agir = async (action: () => Promise<unknown>, succes: string) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", message: errorMessage(e) })
    }
  }

  const agirSecurite = async (action: () => Promise<unknown>, succes: string) => {
    if (enCours) return
    setEnCours(true)
    setRetour(null)
    try {
      await agir(action, succes)
    } finally {
      setEnCours(false)
    }
  }

  const fermer2fa = () => {
    setAction2fa(null)
    setConfirmation(confirmationVide)
    setDeuxFa(null)
    setCode2fa("")
  }

  const modifie = brouillon && parametres && JSON.stringify(brouillon) !== JSON.stringify(parametres)
  const campagne = (cle: keyof Parametres["campagne"], valeur: string | boolean | number) =>
    brouillon && setBrouillon({ ...brouillon, campagne: { ...brouillon.campagne, [cle]: valeur } })
  const nomBatiment = (b: (typeof batiments)[number]) =>
    t(b.nom, b.nom === `Bâtiment ${b.code}` ? `Building ${b.code}` : b.nom)

  return (
    <DcouShell title={admin ? t("Paramètres", "Settings") : t("Mon compte", "My account")} subtitle={admin ? t("Configuration de la plateforme DCOU", "DCOU platform settings") : t("Profil et sécurité", "Profile and security")}>
      {retour && (!profil || retour.type !== "error") && (
        <ActionNotification type={retour.type} message={retour.message} detail={retour.detail} onDismiss={() => setRetour(null)} />
      )}
      {user?.role === "SUPERADMIN" && !activationRequise && (
        <Link href="/superadmin" className="mb-5 inline-block text-sm font-medium underline">
          {t("Retour à la superadministration", "Back to platform administration")}
        </Link>
      )}

      {!activationRequise && <div className="mb-6 flex w-fit flex-wrap gap-1 rounded-full bg-secondary p-1">
        {([["general", t("Général", "General")], ...(admin ? [["residences", t("Cités & bâtiments", "Residences & buildings")], ["audit", "Audit"]] : [])] as const).map(([cle, label]) => (
          <button
            key={cle}
            onClick={() => setOnglet(cle as typeof onglet)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${onglet === cle ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>}

      <div className={activationRequise ? undefined : "grid grid-cols-1 gap-6 lg:grid-cols-3"}>
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Profil */}
          <section hidden={activationRequise || onglet !== "general"} className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Profil", "Profile")}</h3>
            {user && (
              <div className="mt-4 flex items-center gap-4">
                <AvatarInitials initials={user.initiales} size="xl" />
                <div className="flex flex-1 flex-col">
                  <span className="text-base font-semibold tracking-tight">
                    {user.prenom} {user.nom}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t(roleLabels[user.role], s(user.role))}
                    {user.batiment ? ` · ${t("Bâtiment", "Building")} ${user.batiment}` : ""}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {user.email}
                  </span>
                </div>
                {!user.enrolementMfaRequis && (
                  <button
                    onClick={() => {
                      setRetour(null)
                      setProfil({ nom: user.nom, prenom: user.prenom, telephone: user.telephone ?? "", motDePasse: "", ...confirmationVide })
                    }}
                    className="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
                  >
                    {t("Modifier", "Edit")}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Double authentification */}
          <section hidden={onglet !== "general"} className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{t("Double authentification", "Two-factor authentication")}</h3>
                  <p className="text-xs text-muted-foreground">
                    {activationRequise
                      ? t("Confirmez votre mot de passe, puis saisissez le code de votre application pour ouvrir le tableau de bord.", "Confirm your password, then enter the code from your authenticator app to open the dashboard.")
                      : user?.deuxFacteurs ? t("Activée par application d’authentification.", "Enabled with an authenticator app.") : t("Ajoutez un code de vérification à votre connexion.", "Add a verification code to your sign-in.")}
                  </p>
                </div>
              </div>
              {user && !action2fa && !deuxFa && (
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    onClick={() => setAction2fa("configurer")}
                    className="rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-accent"
                  >
                    {user.deuxFacteurs ? t("Remplacer", "Replace") : t("Configurer", "Set up")}
                  </button>
                  {user.deuxFacteurs && !mfaObligatoire && (
                    <button
                      onClick={() => setAction2fa("desactiver")}
                      className="rounded-full border border-destructive/30 px-4 py-2 text-xs font-medium text-destructive hover:bg-destructive/5"
                    >
                      {t("Désactiver", "Disable")}
                    </button>
                  )}
                </div>
              )}
            </div>

            {action2fa && !deuxFa && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (action2fa === "desactiver") {
                    void agirSecurite(async () => {
                      await desactiver2fa(confirmation)
                      fermer2fa()
                    }, t("Double authentification désactivée.", "Two-factor authentication disabled."))
                  } else {
                    void agirSecurite(async () => {
                      setDeuxFa(await configurer2fa(confirmation))
                      setConfirmation(confirmationVide)
                    }, t("Scannez le QR code puis saisissez le code généré.", "Scan the QR code, then enter the generated code."))
                  }
                }}
                className="mt-4"
              >
                <fieldset disabled={enCours} className="flex flex-col gap-3">
                  <Field label={t("Mot de passe actuel", "Current password")}>
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={confirmation.motDePasseActuel}
                      onChange={(e) => setConfirmation({ ...confirmation, motDePasseActuel: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  {user?.deuxFacteurs && (
                    <ChampTotp label={t("Code de l’application actuelle", "Code from your current app")} value={confirmation.codeActuel} onChange={(codeActuel) => setConfirmation({ ...confirmation, codeActuel })} />
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <PrimaryButton type="submit">{action2fa === "desactiver" ? t("Confirmer la désactivation", "Confirm disabling") : t("Continuer", "Continue")}</PrimaryButton>
                    <button type="button" onClick={fermer2fa} className="px-3 py-2 text-xs font-medium hover:underline">{t("Annuler", "Cancel")}</button>
                  </div>
                </fieldset>
              </form>
            )}

            {deuxFa && (
              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border bg-secondary/30 p-3 sm:flex-row sm:items-center">
                <QrCode value={deuxFa.otpauthUrl} size={132} className="shrink-0 rounded-lg bg-white p-1" />
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void agirSecurite(async () => {
                      const { user: compteActif } = await activer2fa(code2fa)
                      if (activationRequise) {
                        window.location.replace(espaceCompte(compteActif))
                        return
                      }
                      fermer2fa()
                    }, user?.deuxFacteurs ? t("Application d’authentification remplacée.", "Authenticator app replaced.") : t("Double authentification activée.", "Two-factor authentication enabled."))
                  }}
                  className="min-w-0 flex-1"
                >
                  <fieldset disabled={enCours} className="flex flex-col gap-2">
                    <p className="text-xs text-muted-foreground">{t("Scannez ce QR code avec Google Authenticator, Authy ou 1Password.", "Scan this QR code with Google Authenticator, Authy or 1Password.")}</p>
                    <p className="text-xs text-muted-foreground">
                      {t("La configuration expire après 10 minutes.", "Setup expires after 10 minutes.")}{" "}
                      {user?.deuxFacteurs && t("Votre application actuelle reste active jusqu’à la confirmation.", "Your current app stays active until you confirm.")}
                    </p>
                    <p className="break-all font-mono text-[11px]">{deuxFa.secret}</p>
                    <ChampTotp label={t("Code de la nouvelle application", "Code from your new app")} value={code2fa} onChange={setCode2fa} />
                    <div className="flex flex-wrap items-center gap-2">
                      <PrimaryButton type="submit">{user?.deuxFacteurs ? t("Confirmer le remplacement", "Confirm replacement") : t("Activer", "Enable")}</PrimaryButton>
                      <button type="button" onClick={fermer2fa} className="px-3 py-2 text-xs font-medium hover:underline">{t("Fermer", "Close")}</button>
                    </div>
                  </fieldset>
                </form>
              </div>
            )}
          </section>

          {/* Campagne */}
          {admin && brouillon && (
            <section hidden={onglet !== "general"} className="rounded-3xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("Campagne d'attribution", "Housing allocation cycle")}
                </h3>
                {!admin && <span className="text-xs text-muted-foreground">{t("Lecture seule", "Read only")}</span>}
              </div>
              <fieldset disabled={!admin} className="mt-4 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium">{t("Dépôt des dossiers ouvert", "Applications open")}</span>
                    <span className="text-xs text-muted-foreground">
                      {t("Les étudiants peuvent soumettre une nouvelle demande", "Students can submit a new application")}
                    </span>
                  </div>
                  <Toggle
                    actif={brouillon.campagne.depotOuvert}
                    label={t("Dépôt des dossiers ouvert", "Applications open")}
                    disabled={!admin}
                    onChange={(v) => campagne("depotOuvert", v)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Field label={t("Année académique", "Academic year")}>
                    <input value={brouillon.campagne.annee} onChange={(e) => campagne("annee", e.target.value)} className={inputClass} />
                  </Field>
                  <Field label={t("Ouverture", "Opening date")}>
                    <input type="date" value={brouillon.campagne.dateDebut} onChange={(e) => campagne("dateDebut", e.target.value)} className={inputClass} />
                  </Field>
                  <Field label={t("Clôture", "Closing date")}>
                    <input type="date" value={brouillon.campagne.dateFin} onChange={(e) => campagne("dateFin", e.target.value)} className={inputClass} />
                  </Field>
                  <Field label={t("Échéance de paiement", "Payment deadline")}>
                    <input type="date" value={brouillon.campagne.echeancePaiement} onChange={(e) => campagne("echeancePaiement", e.target.value)} className={inputClass} />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("Âge minimum d'accès à la cité", "Minimum age for student housing")}>
                    <input
                      type="number"
                      min={10}
                      max={80}
                      value={brouillon.campagne.ageMin}
                      onChange={(e) => campagne("ageMin", Number(e.target.value))}
                      className={inputClass}
                    />
                  </Field>
                  <Field label={t("Âge maximum d'accès à la cité", "Maximum age for student housing")}>
                    <input
                      type="number"
                      min={10}
                      max={80}
                      value={brouillon.campagne.ageMax}
                      onChange={(e) => campagne("ageMax", Number(e.target.value))}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("Ces bornes s'appliquent à l'inscription d'un compte étudiant et au dépôt d'une demande de logement. L'âge est calculé à la date du jour.", "These limits apply when creating a student account or submitting a housing application. Age is calculated as of today.")}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {(["Commune", "Individuelle"] as const).map((type) => (
                    <Field key={type} label={t(`Loyer annuel — chambre ${type.toLowerCase()} (FCFA)`, `Annual rent — ${s(type).toLowerCase()} room (FCFA)`)}>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={brouillon.tarifs[type]}
                        onChange={(e) => setBrouillon({ ...brouillon, tarifs: { ...brouillon.tarifs, [type]: Number(e.target.value) } })}
                        className={inputClass}
                      />
                    </Field>
                  ))}
                </div>
                <ul className="flex flex-col divide-y divide-border">
                  {optionsLibelles.map((o) => (
                    <li key={o.cle} className="flex items-center gap-3 py-3 last:pb-0">
                      <div className="flex flex-1 flex-col">
                        <span className="text-sm font-medium">{t(o.titre[0], o.titre[1])}</span>
                        <span className="text-xs text-muted-foreground">{t(o.description[0], o.description[1])}</span>
                      </div>
                      <Toggle
                        actif={brouillon.options[o.cle]}
                        label={t(o.titre[0], o.titre[1])}
                        disabled={!admin}
                        onChange={(v) => setBrouillon({ ...brouillon, options: { ...brouillon.options, [o.cle]: v } })}
                      />
                    </li>
                  ))}
                </ul>
                {admin && (
                  <PrimaryButton
                    disabled={!modifie}
                    onClick={() => agir(() => enregistrer(brouillon), t("Paramètres de campagne enregistrés.", "Cycle settings saved."))}
                    className="self-end"
                  >
                    {t("Enregistrer", "Save")}
                  </PrimaryButton>
                )}
              </fieldset>
            </section>
          )}

          {/* Établissements proposés dans la demande de chambre */}
          {admin && brouillon && (
            <section hidden={onglet !== "general"} className="rounded-3xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Facultés et écoles", "Faculties and schools")}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{t("Établissements de l'université proposés à l'étudiant dans sa demande de chambre.", "University faculties and schools that students can select on their housing application.")}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {brouillon.etablissements.map((e) => (
                  <li key={e} className="flex items-center gap-2 rounded-full bg-secondary py-1.5 pl-3 pr-1.5 text-xs font-medium">
                    {e}
                    <button
                      aria-label={t(`Retirer ${e}`, `Remove ${e}`)}
                      onClick={() => setBrouillon({ ...brouillon, etablissements: brouillon.etablissements.filter((x) => x !== e) })}
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-background text-muted-foreground hover:text-destructive"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const nom = nouvelEtab.trim()
                  if (nom && !brouillon.etablissements.includes(nom)) setBrouillon({ ...brouillon, etablissements: [...brouillon.etablissements, nom] })
                  setNouvelEtab("")
                }}
                className="mt-4 flex gap-2"
              >
                <input value={nouvelEtab} onChange={(e) => setNouvelEtab(e.target.value)} placeholder={t("Ajouter une faculté ou une école", "Add a faculty or school")} aria-label={t("Nouvel établissement", "New faculty or school")} className={inputClass} />
                <button type="submit" className="shrink-0 rounded-full border border-border px-4 text-sm font-medium hover:bg-accent">{t("Ajouter", "Add")}</button>
                <PrimaryButton type="button" disabled={!modifie} onClick={() => agir(() => enregistrer(brouillon), t("Liste des établissements enregistrée.", "List of faculties and schools saved."))}>
                  {t("Enregistrer", "Save")}
                </PrimaryButton>
              </form>
            </section>
          )}

          {/* Cités et bâtiments */}
          <section hidden={!admin || onglet !== "residences"} className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Cités et bâtiments", "Residences and buildings")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Créez vos cités, puis rattachez-y les bâtiments. Cliquez sur le nom d'une cité pour le modifier : il est mis à jour partout. Les chambres (ajout, capacité, maintenance, suppression) se gèrent dans", "Create residences, then assign buildings to them. Click a residence name to rename it everywhere. Manage rooms (add or delete rooms, change capacity, or schedule maintenance) in")}{" "}
              <a href="/dcou/chambres" className="font-medium text-foreground underline underline-offset-4">{t("Cités & chambres", "Residences & rooms")}</a>.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const nom = nouvelleCite.trim()
                if (nom) void agir(async () => { await creerCite(nom); setNouvelleCite("") }, t(`Cité « ${nom} » créée.`, `Residence “${nom}” created.`))
              }}
              className="mt-4 flex gap-2"
            >
              <input value={nouvelleCite} onChange={(e) => setNouvelleCite(e.target.value)} placeholder={t("Nom de la nouvelle cité", "New residence name")} aria-label={t("Nouvelle cité", "New residence")} className={inputClass} />
              <PrimaryButton type="submit" className="shrink-0">
                <Plus className="h-4 w-4" strokeWidth={2} />
                {t("Ajouter une cité", "Add residence")}
              </PrimaryButton>
            </form>
            <div className="mt-4 flex flex-col gap-4">
              {cites.map((cite) => (
                <div key={cite} className="rounded-2xl border border-border p-3">
                  <input
                    defaultValue={cite}
                    aria-label={t(`Nom de la cité ${cite}`, `Name of residence ${cite}`)}
                    onBlur={(e) => {
                      const nom = e.target.value.trim()
                      if (nom && nom !== cite) void agir(() => renommerCite(cite, nom), t(`Cité renommée : ${nom}.`, `Residence renamed to ${nom}.`))
                      else e.target.value = cite
                    }}
                    className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold outline-none hover:border-border focus:border-brand focus:bg-secondary"
                  />
                  {!batiments.some((b) => b.cite === cite) && (
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      {t("Aucun bâtiment dans cette cité pour le moment.", "This residence has no buildings yet.")}
                      <button
                        onClick={() => agir(() => supprimerCite(cite), t(`Cité « ${cite} » supprimée.`, `Residence “${cite}” deleted.`))}
                        className="rounded-full border border-destructive/30 px-3 py-1.5 font-medium text-destructive hover:bg-destructive/10"
                      >
                        {t("Supprimer la cité", "Delete residence")}
                      </button>
                    </div>
                  )}
                  <ul className="mt-2 flex flex-col gap-2">
                    {batiments.filter((b) => b.cite === cite).map((b) => (
                      <li key={b.code} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="w-24 font-medium">{nomBatiment(b)}</span>
                        <span className="flex-1 text-xs text-muted-foreground">{b.total.toLocaleString(intl)} {t("lits", b.total === 1 ? "bed" : "beds")} · {b.concierge === "Poste vacant" ? t("Poste vacant", "Vacant") : b.concierge}</span>
                        <select
                          value={b.cite}
                          aria-label={t(`Cité du ${b.nom}`, `Residence for ${nomBatiment(b)}`)}
                          onChange={(e) => agir(() => modifierBatiment(b.code, { cite: e.target.value }), t(`${b.nom} rattaché à ${e.target.value}.`, `${nomBatiment(b)} assigned to ${e.target.value}.`))}
                          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                        >
                          {cites.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                        <select
                          value={b.type}
                          aria-label={t(`Type de chambres du ${b.nom}`, `Room type for ${nomBatiment(b)}`)}
                          onChange={(e) => agir(() => modifierBatiment(b.code, { type: e.target.value }), t(`${b.nom} : chambres ${e.target.value.toLowerCase()}s.`, `${nomBatiment(b)}: ${s(e.target.value).toLowerCase()} rooms.`))}
                          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                        >
                          <option value="Commune">{t("Collectives", "Shared")}</option>
                          <option value="Individuelle">{t("Individuelles", "Single")}</option>
                        </select>
                        <button
                          onClick={() => {
                            if (window.confirm(t(`Supprimer le ${b.nom} et toutes ses chambres ?`, `Delete ${nomBatiment(b)} and all its rooms?`))) void agir(() => supprimerBatiment(b.code), t(`${b.nom} supprimé.`, `${nomBatiment(b)} deleted.`))
                          }}
                          className="rounded-full border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                        >
                          {t("Supprimer", "Delete")}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void agir(async () => {
                  await creerBatiment(nouveauBat)
                  setNouveauBat({ ...nouveauBat, code: "" })
                }, t(`Bâtiment ${nouveauBat.code.toUpperCase()} créé.`, `Building ${nouveauBat.code.toUpperCase()} created.`))
              }}
              className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 lg:grid-cols-6"
            >
              <Field label="Code">
                <input required maxLength={2} value={nouveauBat.code} onChange={(e) => setNouveauBat({ ...nouveauBat, code: e.target.value.toUpperCase() })} placeholder="F" className={inputClass} />
              </Field>
              <Field label={t("Cité", "Residence")} className="lg:col-span-2">
                <select required value={nouveauBat.cite} onChange={(e) => setNouveauBat({ ...nouveauBat, cite: e.target.value })} className={inputClass}>
                  <option value="" disabled>
                    {t("Choisir une cité…", "Select a residence…")}
                  </option>
                  {cites.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label={t("Chambres", "Rooms")}>
                <select value={nouveauBat.type} onChange={(e) => setNouveauBat({ ...nouveauBat, type: e.target.value })} className={inputClass}>
                  <option value="Commune">{t("Collectives", "Shared")}</option>
                  <option value="Individuelle">{t("Individuelles", "Single")}</option>
                </select>
              </Field>
              <Field label={t("Niveaux", "Floors")}>
                <input type="number" min={1} max={9} value={nouveauBat.niveaux} onChange={(e) => setNouveauBat({ ...nouveauBat, niveaux: Number(e.target.value) })} className={inputClass} />
              </Field>
              <Field label={t("Chambres / niveau", "Rooms per floor")}>
                <input type="number" min={0} max={60} value={nouveauBat.chambresParNiveau} onChange={(e) => setNouveauBat({ ...nouveauBat, chambresParNiveau: Number(e.target.value) })} className={inputClass} />
              </Field>
              <PrimaryButton type="submit" className="col-span-2 lg:col-span-6">
                {t("Ajouter le bâtiment", "Add building")}
              </PrimaryButton>
            </form>
          </section>

        </div>

        {!activationRequise && <div className="flex flex-col gap-6">
          {/* Journal d'audit */}
          <section hidden={!admin || onglet !== "audit"} className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <ScrollText className="h-4 w-4" strokeWidth={1.75} />
              {t("Journal d'audit", "Audit log")}
            </h3>
            <ol className="mt-4 flex max-h-[28rem] flex-col gap-3 overflow-y-auto pr-1">
              {audit.length === 0 && <li className="text-sm text-muted-foreground">{t("Aucune action enregistrée.", "No actions recorded.")}</li>}
              {audit.map((a) => (
                <li key={a.id} className="flex flex-col gap-0.5 border-l-2 border-border pl-3">
                  <span className="text-sm font-medium leading-snug">{a.action}</span>
                  <span className="text-xs text-muted-foreground">{a.detail}</span>
                  <span className="text-[10px] text-muted-foreground/70">
                    {a.acteur} · {a.date} {a.heure}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <p className="text-xs text-muted-foreground">Version</p>
            <p className="mt-1 text-sm font-medium">DCOU Platform v1.0 · UY1</p>
            <button
              onClick={logout}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-destructive/30 px-4 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              {t("Se déconnecter", "Sign out")}
            </button>
          </section>
        </div>}
      </div>

      {/* Édition du profil */}
      <ModalDialog
        isOpen={!!profil}
        onClose={() => {
          if (enCours) return
          setProfil(null)
          setRetour(null)
        }}
        title={t("Modifier mon profil", "Edit my profile")}
      >
        {profil && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const { nom, prenom, telephone, motDePasse, motDePasseActuel, codeActuel } = profil
              void agirSecurite(async () => {
                await updateProfil(motDePasse
                  ? { nom, prenom, telephone, motDePasse, motDePasseActuel, codeActuel }
                  : { nom, prenom, telephone })
                if (motDePasse) fermer2fa()
                setProfil(null)
              }, t("Profil mis à jour.", "Profile updated."))
            }}
          >
            <fieldset disabled={enCours} className="flex flex-col gap-3 py-1">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Prénom", "First name")}>
                  <input required value={profil.prenom} onChange={(e) => setProfil({ ...profil, prenom: e.target.value })} className={inputClass} />
                </Field>
                <Field label={t("Nom", "Last name")}>
                  <input required value={profil.nom} onChange={(e) => setProfil({ ...profil, nom: e.target.value })} className={inputClass} />
                </Field>
              </div>
              <Field label={t("Téléphone", "Phone number")}>
                <input type="tel" value={profil.telephone} onChange={(e) => setProfil({ ...profil, telephone: e.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Nouveau mot de passe (laisser vide pour conserver l’actuel)", "New password (leave blank to keep your current password)")}>
                <input
                  type="password"
                  minLength={8}
                  maxLength={200}
                  autoComplete="new-password"
                  value={profil.motDePasse}
                  onChange={(e) => setProfil({ ...profil, motDePasse: e.target.value })}
                  className={inputClass}
                />
              </Field>
              {profil.motDePasse && (
                <>
                  <Field label={t("Mot de passe actuel", "Current password")}>
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={profil.motDePasseActuel}
                      onChange={(e) => setProfil({ ...profil, motDePasseActuel: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  {user?.deuxFacteurs && (
                    <ChampTotp label={t("Code de l’application actuelle", "Code from your current app")} value={profil.codeActuel} onChange={(codeActuel) => setProfil({ ...profil, codeActuel })} />
                  )}
                </>
              )}
              {retour?.type === "error" && <div role="alert"><ActionNotification type="error" message={retour.message} /></div>}
              <PrimaryButton type="submit" className="mt-1">{t("Enregistrer", "Save")}</PrimaryButton>
            </fieldset>
          </form>
        )}
      </ModalDialog>

    </DcouShell>
  )
}
