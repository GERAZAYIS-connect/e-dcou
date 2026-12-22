"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useChambres, useEquipe, useSession } from "@/lib/client/stores"
import { errorMessage } from "@/lib/client/api"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { AvatarInitials } from "@/components/shared/avatar-initials"
import { Field, inputClass, PrimaryButton, Toggle } from "@/components/shared/form"
import { Plus } from "lucide-react"
import { roleLabels, STAFF_ROLES, type Role } from "@/lib/types"

export default function EquipePage() {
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
    <DcouShell title="Équipe & accès" subtitle="Comptes du personnel, rôles, bâtiments et invitations">
      {retour && <ActionNotification type={retour.type} message={retour.message} detail={retour.detail} onDismiss={() => setRetour(null)} />}

      <section className="rounded-3xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Membres du personnel</h1>
            <p className="mt-1 text-xs text-muted-foreground">{equipe.length} compte(s) · les rôles sensibles sont réservés à l&apos;administrateur.</p>
          </div>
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
                      aria-label={`Bâtiment de ${m.nom}`}
                      onChange={(e) => agir(() => modifier(m.id, { batiment: e.target.value }), `${m.nom} affecté au Bâtiment ${e.target.value}.`)}
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                    >
                      {batiments.map((b) => (
                        <option key={b.code} value={b.code}>Bât. {b.code}</option>
                      ))}
                    </select>
                  )}
                  <select
                    value={m.role}
                    aria-label={`Rôle de ${m.nom}`}
                    onChange={(e) => {
                      const role = e.target.value as Role
                      const libre = batiments.find((b) => !conciergeDe(b.code))?.code
                      if (role === "CONCIERGE" && !libre)
                        return setRetour({ type: "error", message: "Chaque bâtiment a déjà un concierge actif. Désactivez d'abord le compte à remplacer." })
                      void agir(() => modifier(m.id, role === "CONCIERGE" ? { role, batiment: libre } : { role }), `Rôle de ${m.nom} mis à jour.`)
                    }}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-xs outline-none"
                  >
                    {STAFF_ROLES.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                  </select>
                  <Toggle
                    actif={m.actif}
                    label={`Compte de ${m.nom} actif`}
                    onChange={(actif) => agir(() => modifier(m.id, { actif }), actif ? "Compte réactivé." : "Compte désactivé.")}
                  />
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {roleLabels[m.role]}{m.batiment ? ` · Bât. ${m.batiment}` : ""}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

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
                {STAFF_ROLES.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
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
                  <option value="" disabled>Choisir un bâtiment…</option>
                  {batiments.map((b) => {
                    const actuel = conciergeDe(b.code)
                    return (
                      <option key={b.code} value={b.code} disabled={!!actuel}>
                        {b.nom} — {b.cite}{actuel ? ` (déjà confié à ${actuel.nom})` : ""}
                      </option>
                    )
                  })}
                </select>
              </Field>
            )}
            <PrimaryButton type="submit" className="mt-1">Créer le compte</PrimaryButton>
          </form>
        )}
      </ModalDialog>
    </DcouShell>
  )
}
