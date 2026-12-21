"use client"

import { useEffect, useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useAudit, useChambres, useEquipe, useParametres, useSession, activer2fa, configurer2fa, desactiver2fa } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { QrCode } from "@/components/shared/qr-code"
import { Field, inputClass, PrimaryButton, Toggle } from "@/components/shared/form"
import { Mail, Plus, LogOut, ScrollText, ShieldCheck } from "lucide-react"
import { roleLabels, STAFF_ROLES, type Parametres, type Role } from "@/lib/types"

const optionsLibelles: { cle: keyof Parametres["options"]; titre: string; description: string }[] = [
  { cle: "paiementMomo", titre: "Paiement Mobile Money", description: "Autoriser MTN MoMo et Orange Money dans l'espace étudiant" },
  { cle: "validationOcr", titre: "Lecture automatique de la fiche", description: "Pré-remplissage par OCR (nécessite un fournisseur configuré)" },
  { cle: "notificationsSms", titre: "Notifications SMS", description: "Doubler les notifications de statut par SMS" },
  { cle: "maquette3d", titre: "Maquette 3D du campus", description: "Afficher la vue 3D des bâtiments sur l'accueil public, le tableau de bord et le registre des chambres" },
]

export default function ParametresPage() {
  const { user, logout, updateProfil } = useSession()
  // La configuration, l'équipe et le journal d'audit ne concernent que l'administrateur.
  const admin = user?.role === "ADMIN"
  const { parametres, enregistrer } = useParametres(admin)
  const { equipe, inviter, modifier } = useEquipe(admin)
  const { cites, batiments, creerBatiment, modifierBatiment, supprimerBatiment, renommerCite, creerCite, supprimerCite } = useChambres(admin)
  const [nouvelleCite, setNouvelleCite] = useState("")
  const [nouvelEtab, setNouvelEtab] = useState("")
  const [nouveauBat, setNouveauBat] = useState({ code: "", cite: "", type: "Commune", niveaux: 3, chambresParNiveau: 10 })
  const audit = useAudit(admin)
  const conciergeDe = (code: string) => equipe.find((m) => m.actif && m.role === "CONCIERGE" && m.batiment === code)

  const [brouillon, setBrouillon] = useState<Parametres | null>(null)
  const [profil, setProfil] = useState<{ nom: string; prenom: string; telephone: string; motDePasse: string } | null>(null)
  const [deuxFa, setDeuxFa] = useState<{ secret: string; otpauthUrl: string } | null>(null)
  const [code2fa, setCode2fa] = useState("")
  const [invitation, setInvitation] = useState<{ nom: string; prenom: string; email: string; role: Role; batiment?: string } | null>(null)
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

  const modifie = brouillon && parametres && JSON.stringify(brouillon) !== JSON.stringify(parametres)
  const campagne = (cle: keyof Parametres["campagne"], valeur: string | boolean) =>
    brouillon && setBrouillon({ ...brouillon, campagne: { ...brouillon.campagne, [cle]: valeur } })

  return (
    <DcouShell title={admin ? "Paramètres" : "Mon compte"} subtitle={admin ? "Configuration de la plateforme DCOU" : "Profil et sécurité"}>
      {retour && (
        <ActionNotification type={retour.type} message={retour.message} detail={retour.detail} onDismiss={() => setRetour(null)} />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Profil */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Profil</h3>
            {user && (
              <div className="mt-4 flex items-center gap-4">
                <AvatarInitials initials={user.initiales} size="xl" />
                <div className="flex flex-1 flex-col">
                  <span className="text-base font-semibold tracking-tight">
                    {user.prenom} {user.nom}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {roleLabels[user.role]}
                    {user.batiment ? ` · Bâtiment ${user.batiment}` : ""}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {user.email}
                  </span>
                </div>
                <button
                  onClick={() =>
                    setProfil({ nom: user.nom, prenom: user.prenom, telephone: user.telephone ?? "", motDePasse: "" })
                  }
                  className="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
                >
                  Modifier
                </button>
              </div>
            )}
          </section>

          {/* Double authentification */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">Double authentification</h3>
                  <p className="text-xs text-muted-foreground">
                    {user?.deuxFacteurs ? "Activée par application d'authentification." : "Désactivée : un code TOTP protège votre connexion."}
                  </p>
                </div>
              </div>
              {!user?.deuxFacteurs && !deuxFa && (
                <button
                  onClick={() => agir(async () => setDeuxFa(await configurer2fa()), "Scannez le QR code puis saisissez le code généré.")}
                  className="rounded-full border border-border px-4 py-2 text-xs font-medium hover:bg-accent"
                >
                  Configurer
                </button>
              )}
            </div>

            {deuxFa && !user?.deuxFacteurs && (
              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-border bg-secondary/30 p-3 sm:flex-row sm:items-center">
                <QrCode value={deuxFa.otpauthUrl} size={132} className="shrink-0 rounded-lg bg-white p-1" />
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-xs text-muted-foreground">Scannez ce QR code avec Google Authenticator, Authy ou 1Password.</p>
                  <p className="break-all font-mono text-[11px]">{deuxFa.secret}</p>
                  <div className="flex gap-2">
                    <input
                      value={code2fa}
                      onChange={(e) => setCode2fa(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Code à 6 chiffres"
                      inputMode="numeric"
                      className="h-9 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                    />
                    <button
                      onClick={() => agir(() => activer2fa(code2fa), "Double authentification activée.")}
                      className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                    >
                      Activer
                    </button>
                  </div>
                </div>
              </div>
            )}

            {user?.deuxFacteurs && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <input
                  value={code2fa}
                  onChange={(e) => setCode2fa(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Code à 6 chiffres"
                  inputMode="numeric"
                  className="h-9 w-40 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                />
                <button
                  onClick={() => agir(() => desactiver2fa(code2fa), "Double authentification désactivée.")}
                  className="rounded-full border border-destructive/30 px-4 py-2 text-xs font-medium text-destructive hover:bg-destructive/5"
                >
                  Désactiver
                </button>
              </div>
            )}
          </section>

          {/* Campagne */}
          {admin && brouillon && (
            <section className="rounded-3xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Campagne d&apos;attribution
                </h3>
                {!admin && <span className="text-xs text-muted-foreground">Lecture seule</span>}
              </div>
              <fieldset disabled={!admin} className="mt-4 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium">Dépôt des dossiers ouvert</span>
                    <span className="text-xs text-muted-foreground">
                      Les étudiants peuvent soumettre une nouvelle demande
                    </span>
                  </div>
                  <Toggle
                    actif={brouillon.campagne.depotOuvert}
                    label="Dépôt des dossiers ouvert"
                    disabled={!admin}
                    onChange={(v) => campagne("depotOuvert", v)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Field label="Année académique">
                    <input value={brouillon.campagne.annee} onChange={(e) => campagne("annee", e.target.value)} className={inputClass} />
                  </Field>
                  <Field label="Ouverture">
                    <input type="date" value={brouillon.campagne.dateDebut} onChange={(e) => campagne("dateDebut", e.target.value)} className={inputClass} />
                  </Field>
                  <Field label="Clôture">
                    <input type="date" value={brouillon.campagne.dateFin} onChange={(e) => campagne("dateFin", e.target.value)} className={inputClass} />
                  </Field>
                  <Field label="Échéance de paiement">
                    <input type="date" value={brouillon.campagne.echeancePaiement} onChange={(e) => campagne("echeancePaiement", e.target.value)} className={inputClass} />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(["Commune", "Individuelle"] as const).map((t) => (
                    <Field key={t} label={`Loyer annuel — chambre ${t.toLowerCase()} (FCFA)`}>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={brouillon.tarifs[t]}
                        onChange={(e) => setBrouillon({ ...brouillon, tarifs: { ...brouillon.tarifs, [t]: Number(e.target.value) } })}
                        className={inputClass}
                      />
                    </Field>
                  ))}
                </div>
                <ul className="flex flex-col divide-y divide-border">
                  {optionsLibelles.map((o) => (
                    <li key={o.cle} className="flex items-center gap-3 py-3 last:pb-0">
                      <div className="flex flex-1 flex-col">
                        <span className="text-sm font-medium">{o.titre}</span>
                        <span className="text-xs text-muted-foreground">{o.description}</span>
                      </div>
                      <Toggle
                        actif={brouillon.options[o.cle]}
                        label={o.titre}
                        disabled={!admin}
                        onChange={(v) => setBrouillon({ ...brouillon, options: { ...brouillon.options, [o.cle]: v } })}
                      />
                    </li>
                  ))}
                </ul>
                {admin && (
                  <PrimaryButton
                    disabled={!modifie}
                    onClick={() => agir(() => enregistrer(brouillon), "Paramètres de campagne enregistrés.")}
                    className="self-end"
                  >
                    Enregistrer
                  </PrimaryButton>
                )}
              </fieldset>
            </section>
          )}

          {/* Établissements proposés dans la demande de chambre */}
          {admin && brouillon && (
            <section className="rounded-3xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Facultés et écoles</h3>
              <p className="mt-1 text-xs text-muted-foreground">Établissements de l&apos;université proposés à l&apos;étudiant dans sa demande de chambre.</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {brouillon.etablissements.map((e) => (
                  <li key={e} className="flex items-center gap-2 rounded-full bg-secondary py-1.5 pl-3 pr-1.5 text-xs font-medium">
                    {e}
                    <button
                      aria-label={`Retirer ${e}`}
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
                <input value={nouvelEtab} onChange={(e) => setNouvelEtab(e.target.value)} placeholder="Ajouter une faculté ou une école" aria-label="Nouvel établissement" className={inputClass} />
                <button type="submit" className="shrink-0 rounded-full border border-border px-4 text-sm font-medium hover:bg-accent">Ajouter</button>
                <PrimaryButton type="button" disabled={!modifie} onClick={() => agir(() => enregistrer(brouillon), "Liste des établissements enregistrée.")}>
                  Enregistrer
                </PrimaryButton>
              </form>
            </section>
          )}

          {/* Cités et bâtiments */}
          <section hidden={!admin} className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Cités et bâtiments</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Créez vos cités, puis rattachez-y les bâtiments. Cliquez sur le nom d&apos;une cité pour le modifier : il est mis à jour partout.
              Les chambres (ajout, capacité, maintenance, suppression) se gèrent dans{" "}
              <a href="/dcou/chambres" className="font-medium text-foreground underline underline-offset-4">Cités &amp; chambres</a>.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const nom = nouvelleCite.trim()
                if (nom) void agir(async () => { await creerCite(nom); setNouvelleCite("") }, `Cité « ${nom} » créée.`)
              }}
              className="mt-4 flex gap-2"
            >
              <input value={nouvelleCite} onChange={(e) => setNouvelleCite(e.target.value)} placeholder="Nom de la nouvelle cité" aria-label="Nouvelle cité" className={inputClass} />
              <PrimaryButton type="submit" className="shrink-0">
                <Plus className="h-4 w-4" strokeWidth={2} />
                Ajouter une cité
              </PrimaryButton>
            </form>
            <div className="mt-4 flex flex-col gap-4">
              {cites.map((cite) => (
                <div key={cite} className="rounded-2xl border border-border p-3">
                  <input
                    defaultValue={cite}
                    aria-label={`Nom de la cité ${cite}`}
                    onBlur={(e) => {
                      const nom = e.target.value.trim()
                      if (nom && nom !== cite) void agir(() => renommerCite(cite, nom), `Cité renommée : ${nom}.`)
                      else e.target.value = cite
                    }}
                    className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold outline-none hover:border-border focus:border-brand focus:bg-secondary"
                  />
                  {!batiments.some((b) => b.cite === cite) && (
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      Aucun bâtiment dans cette cité pour le moment.
                      <button
                        onClick={() => agir(() => supprimerCite(cite), `Cité « ${cite} » supprimée.`)}
                        className="rounded-full border border-destructive/30 px-3 py-1.5 font-medium text-destructive hover:bg-destructive/10"
                      >
                        Supprimer la cité
                      </button>
                    </div>
                  )}
                  <ul className="mt-2 flex flex-col gap-2">
                    {batiments.filter((b) => b.cite === cite).map((b) => (
                      <li key={b.code} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="w-24 font-medium">{b.nom}</span>
                        <span className="flex-1 text-xs text-muted-foreground">{b.total} lits · {b.concierge}</span>
                        <select
                          value={b.cite}
                          aria-label={`Cité du ${b.nom}`}
                          onChange={(e) => agir(() => modifierBatiment(b.code, { cite: e.target.value }), `${b.nom} rattaché à ${e.target.value}.`)}
                          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                        >
                          {cites.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                        <select
                          value={b.type}
                          aria-label={`Type de chambres du ${b.nom}`}
                          onChange={(e) => agir(() => modifierBatiment(b.code, { type: e.target.value }), `${b.nom} : chambres ${e.target.value.toLowerCase()}s.`)}
                          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                        >
                          <option value="Commune">Collectives</option>
                          <option value="Individuelle">Individuelles</option>
                        </select>
                        <button
                          onClick={() => {
                            if (window.confirm(`Supprimer le ${b.nom} et toutes ses chambres ?`)) void agir(() => supprimerBatiment(b.code), `${b.nom} supprimé.`)
                          }}
                          className="rounded-full border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                        >
                          Supprimer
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
                }, `Bâtiment ${nouveauBat.code.toUpperCase()} créé.`)
              }}
              className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 lg:grid-cols-6"
            >
              <Field label="Code">
                <input required maxLength={2} value={nouveauBat.code} onChange={(e) => setNouveauBat({ ...nouveauBat, code: e.target.value.toUpperCase() })} placeholder="F" className={inputClass} />
              </Field>
              <Field label="Cité" className="lg:col-span-2">
                <select required value={nouveauBat.cite} onChange={(e) => setNouveauBat({ ...nouveauBat, cite: e.target.value })} className={inputClass}>
                  <option value="" disabled>
                    Choisir une cité…
                  </option>
                  {cites.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Chambres">
                <select value={nouveauBat.type} onChange={(e) => setNouveauBat({ ...nouveauBat, type: e.target.value })} className={inputClass}>
                  <option value="Commune">Collectives</option>
                  <option value="Individuelle">Individuelles</option>
                </select>
              </Field>
              <Field label="Niveaux">
                <input type="number" min={1} max={9} value={nouveauBat.niveaux} onChange={(e) => setNouveauBat({ ...nouveauBat, niveaux: Number(e.target.value) })} className={inputClass} />
              </Field>
              <Field label="Chambres / niveau">
                <input type="number" min={0} max={60} value={nouveauBat.chambresParNiveau} onChange={(e) => setNouveauBat({ ...nouveauBat, chambresParNiveau: Number(e.target.value) })} className={inputClass} />
              </Field>
              <PrimaryButton type="submit" className="col-span-2 lg:col-span-6">
                Ajouter le bâtiment
              </PrimaryButton>
            </form>
          </section>

          {/* Équipe */}
          <section hidden={!admin} className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Équipe & accès</h3>
              {admin && (
                <button
                  onClick={() => setInvitation({ nom: "", prenom: "", email: "", role: "GESTIONNAIRE" })}
                  className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                  Inviter
                </button>
              )}
            </div>
            <ul className="mt-4 flex flex-col gap-2">
              {equipe.map((m) => (
                <li key={m.id} className={`flex items-center gap-3 rounded-2xl border border-border p-3 ${m.actif ? "" : "opacity-60"}`}>
                  <AvatarInitials initials={m.initiales} size="md" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium leading-tight">{m.nom}</span>
                    <span className="truncate text-xs text-muted-foreground">{m.email}</span>
                  </div>
                  {admin && m.id !== user?.id ? (
                    <>
                      {m.role === "CONCIERGE" && (
                        <select
                          value={m.batiment ?? ""}
                          aria-label={`Bâtiment de ${m.nom}`}
                          onChange={(e) => agir(() => modifier(m.id, { batiment: e.target.value }), `${m.nom} affecté au Bâtiment ${e.target.value}.`)}
                          className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                        >
                          {batiments.map((b) => (
                            <option key={b.code} value={b.code}>
                              Bât. {b.code}
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        value={m.role}
                        aria-label={`Rôle de ${m.nom}`}
                        onChange={(e) => {
                          const role = e.target.value as Role
                          // Un concierge doit recevoir un bâtiment : on propose le premier sans concierge actif.
                          const libre = batiments.find((b) => !conciergeDe(b.code))?.code
                          if (role === "CONCIERGE" && !libre)
                            return setRetour({ type: "error", message: "Chaque bâtiment a déjà un concierge actif. Désactivez d'abord le compte à remplacer." })
                          void agir(() => modifier(m.id, role === "CONCIERGE" ? { role, batiment: libre } : { role }), `Rôle de ${m.nom} mis à jour.`)
                        }}
                        className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                      >
                        {STAFF_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {roleLabels[r]}
                          </option>
                        ))}
                      </select>
                      <Toggle
                        actif={m.actif}
                        label={`Compte de ${m.nom} actif`}
                        onChange={(actif) => agir(() => modifier(m.id, { actif }), actif ? "Compte réactivé." : "Compte désactivé.")}
                      />
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {roleLabels[m.role]}
                      {m.batiment ? ` · Bât. ${m.batiment}` : ""}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          {/* Journal d'audit */}
          <section hidden={!admin} className="rounded-3xl border border-border bg-card p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <ScrollText className="h-4 w-4" strokeWidth={1.75} />
              Journal d&apos;audit
            </h3>
            <ol className="mt-4 flex max-h-[28rem] flex-col gap-3 overflow-y-auto pr-1">
              {audit.length === 0 && <li className="text-sm text-muted-foreground">Aucune action enregistrée.</li>}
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
              Se déconnecter
            </button>
          </section>
        </div>
      </div>

      {/* Édition du profil */}
      <ModalDialog isOpen={!!profil} onClose={() => setProfil(null)} title="Modifier mon profil">
        {profil && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const { motDePasse, ...reste } = profil
              setProfil(null)
              void agir(() => updateProfil(motDePasse ? profil : reste), "Profil mis à jour.")
            }}
            className="flex flex-col gap-3 py-1"
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prénom">
                <input required value={profil.prenom} onChange={(e) => setProfil({ ...profil, prenom: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Nom">
                <input required value={profil.nom} onChange={(e) => setProfil({ ...profil, nom: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label="Téléphone">
              <input type="tel" value={profil.telephone} onChange={(e) => setProfil({ ...profil, telephone: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Nouveau mot de passe (laisser vide pour conserver l'actuel)">
              <input
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={profil.motDePasse}
                onChange={(e) => setProfil({ ...profil, motDePasse: e.target.value })}
                className={inputClass}
              />
            </Field>
            <PrimaryButton type="submit" className="mt-1">
              Enregistrer
            </PrimaryButton>
          </form>
        )}
      </ModalDialog>

      {/* Invitation */}
      <ModalDialog isOpen={!!invitation} onClose={() => setInvitation(null)} title="Inviter un membre de l'équipe">
        {invitation && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                const { motDePasseProvisoire } = await inviter(invitation)
                setRetour({
                  type: "info",
                  message: `Compte créé pour ${invitation.prenom} ${invitation.nom}`,
                  detail: `Mot de passe provisoire à lui transmettre : ${motDePasseProvisoire} — il ne sera plus affiché.`,
                })
              } catch (err) {
                setRetour({ type: "error", message: errorMessage(err) })
              }
              setInvitation(null)
            }}
            className="flex flex-col gap-3 py-1"
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prénom">
                <input required value={invitation.prenom} onChange={(e) => setInvitation({ ...invitation, prenom: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Nom">
                <input required value={invitation.nom} onChange={(e) => setInvitation({ ...invitation, nom: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label="Email professionnel">
              <input required type="email" value={invitation.email} onChange={(e) => setInvitation({ ...invitation, email: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Rôle">
              <select value={invitation.role} onChange={(e) => setInvitation({ ...invitation, role: e.target.value as Role })} className={inputClass}>
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {roleLabels[r]}
                  </option>
                ))}
              </select>
            </Field>
            {invitation.role === "CONCIERGE" && (
              <Field label="Bâtiment dont il aura la charge">
                <select
                  required
                  value={invitation.batiment ?? ""}
                  onChange={(e) => setInvitation({ ...invitation, batiment: e.target.value })}
                  className={inputClass}
                >
                  <option value="" disabled>
                    Choisir un bâtiment…
                  </option>
                  {batiments.map((b) => {
                    const actuel = conciergeDe(b.code)
                    return (
                      <option key={b.code} value={b.code} disabled={!!actuel}>
                        {b.nom} — {b.cite}
                        {actuel ? ` (déjà confié à ${actuel.nom})` : ""}
                      </option>
                    )
                  })}
                </select>
              </Field>
            )}
            <PrimaryButton type="submit" className="mt-1">
              Créer le compte
            </PrimaryButton>
          </form>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
