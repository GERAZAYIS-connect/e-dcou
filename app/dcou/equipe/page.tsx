"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useChambres, useEquipe, useSession } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { Field, inputClass, PrimaryButton, Toggle } from "@/components/shared/form"
import { Plus } from "lucide-react"
import { roleLabels, STAFF_ROLES, type Role } from "@/lib/types"

export default function EquipePage() {
  const { t, s } = useI18n()
  const { user } = useSession()
  const admin = user?.role === "ADMIN"
  const { equipe, inviter, modifier } = useEquipe(admin)
  const { batiments } = useChambres(admin)
  const [invitation, setInvitation] = useState<{ nom: string; prenom: string; email: string; role: Role; batiment?: string } | null>(null)
  const [retour, setRetour] = useState<{ type: "success" | "error" | "info"; message: string; detail?: string } | null>(null)
  const conciergeDe = (code: string) => equipe.find((m) => m.actif && m.role === "CONCIERGE" && m.batiment === code)

  const agir = async (action: () => Promise<unknown>, succes: string) => {
    try {
      await action()
      setRetour({ type: "success", message: succes })
    } catch (e) {
      setRetour({ type: "error", message: errorMessage(e) })
    }
  }

  return (
    <DcouShell title={t("Équipe & accès", "Team & access")} subtitle={t("Comptes du personnel, rôles, bâtiments et invitations", "Staff accounts, roles, buildings and invitations")}>
      {retour && <ActionNotification type={retour.type} message={retour.message} detail={retour.detail} onDismiss={() => setRetour(null)} />}

      <section className="rounded-3xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Membres du personnel", "Staff members")}</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {t(`${equipe.length} compte(s) · les rôles sensibles sont réservés à l'administrateur.`, `${equipe.length} ${equipe.length === 1 ? "account" : "accounts"} · Only administrators can assign sensitive roles.`)}
            </p>
          </div>
          {admin && (
            <button
              onClick={() => setInvitation({ nom: "", prenom: "", email: "", role: "GESTIONNAIRE" })}
              className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              {t("Inviter", "Invite")}
            </button>
          )}
        </div>

        <ul className="mt-4 flex flex-col gap-2">
          {equipe.map((m) => (
            <li key={m.id} className={`flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3 ${m.actif ? "" : "opacity-60"}`}>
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
                      aria-label={t(`Bâtiment de ${m.nom}`, `Building for ${m.nom}`)}
                      onChange={(e) => agir(() => modifier(m.id, { batiment: e.target.value }), t(`${m.nom} affecté au Bâtiment ${e.target.value}.`, `${m.nom} assigned to Building ${e.target.value}.`))}
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                    >
                      {batiments.map((b) => (
                        <option key={b.code} value={b.code}>{t("Bât.", "Bldg.")} {b.code}</option>
                      ))}
                    </select>
                  )}
                  <select
                    value={m.role}
                    aria-label={t(`Rôle de ${m.nom}`, `Role for ${m.nom}`)}
                    onChange={(e) => {
                      const role = e.target.value as Role
                      const libre = batiments.find((b) => !conciergeDe(b.code))?.code
                      if (role === "CONCIERGE" && !libre)
                        return setRetour({ type: "error", message: t("Chaque bâtiment a déjà un concierge actif. Désactivez d'abord le compte à remplacer.", "Every building already has an active caretaker. First deactivate the account you want to replace.") })
                      void agir(() => modifier(m.id, role === "CONCIERGE" ? { role, batiment: libre } : { role }), t(`Rôle de ${m.nom} mis à jour.`, `Role updated for ${m.nom}.`))
                    }}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                  >
                    {STAFF_ROLES.map((r) => <option key={r} value={r}>{t(roleLabels[r], s(r))}</option>)}
                  </select>
                  <Toggle
                    actif={m.actif}
                    label={t(`Compte de ${m.nom} actif`, `Active account for ${m.nom}`)}
                    onChange={(actif) => agir(() => modifier(m.id, { actif }), actif ? t("Compte réactivé.", "Account reactivated.") : t("Compte désactivé.", "Account deactivated."))}
                  />
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t(roleLabels[m.role], s(m.role))}{m.batiment ? ` · ${t("Bât.", "Bldg.")} ${m.batiment}` : ""}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <ModalDialog isOpen={!!invitation} onClose={() => setInvitation(null)} title={t("Inviter un membre de l'équipe", "Invite a team member")}>
        {invitation && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                const { motDePasseProvisoire } = await inviter(invitation)
                setRetour({
                  type: "info",
                  message: t(`Compte créé pour ${invitation.prenom} ${invitation.nom}`, `Account created for ${invitation.prenom} ${invitation.nom}`),
                  detail: t(`Mot de passe provisoire à lui transmettre : ${motDePasseProvisoire} — il ne sera plus affiché.`, `Share this temporary password with them: ${motDePasseProvisoire} — it will not be shown again.`),
                })
              } catch (err) {
                setRetour({ type: "error", message: errorMessage(err) })
              }
              setInvitation(null)
            }}
            className="flex flex-col gap-3 py-1"
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Prénom", "First name")}>
                <input required value={invitation.prenom} onChange={(e) => setInvitation({ ...invitation, prenom: e.target.value })} className={inputClass} />
              </Field>
              <Field label={t("Nom", "Last name")}>
                <input required value={invitation.nom} onChange={(e) => setInvitation({ ...invitation, nom: e.target.value })} className={inputClass} />
              </Field>
            </div>
            <Field label={t("Email professionnel", "Work email")}>
              <input required type="email" value={invitation.email} onChange={(e) => setInvitation({ ...invitation, email: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t("Rôle", "Role")}>
              <select value={invitation.role} onChange={(e) => setInvitation({ ...invitation, role: e.target.value as Role })} className={inputClass}>
                {STAFF_ROLES.map((r) => <option key={r} value={r}>{t(roleLabels[r], s(r))}</option>)}
              </select>
            </Field>
            {invitation.role === "CONCIERGE" && (
              <Field label={t("Bâtiment dont il aura la charge", "Building to manage")}>
                <select
                  required
                  value={invitation.batiment ?? ""}
                  onChange={(e) => setInvitation({ ...invitation, batiment: e.target.value })}
                  className={inputClass}
                >
                  <option value="" disabled>{t("Choisir un bâtiment…", "Select a building…")}</option>
                  {batiments.map((b) => {
                    const actuel = conciergeDe(b.code)
                    return (
                      <option key={b.code} value={b.code} disabled={!!actuel}>
                        {t(b.nom, b.nom === `Bâtiment ${b.code}` ? `Building ${b.code}` : b.nom)} — {b.cite}{actuel ? t(` (déjà confié à ${actuel.nom})`, ` (already assigned to ${actuel.nom})`) : ""}
                      </option>
                    )
                  })}
                </select>
              </Field>
            )}
            <PrimaryButton type="submit" className="mt-1">{t("Créer le compte", "Create account")}</PrimaryButton>
          </form>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
