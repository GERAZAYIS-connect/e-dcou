import { DcouShell } from "@/components/dcou-shell"
import { adminProfil, parametresGeneraux, equipeMembres } from "@/lib/mock-data"
import { Mail, ChevronRight, Plus, ShieldCheck, Globe, Bell, LogOut } from "lucide-react"

function Toggle({ actif }: { actif: boolean }) {
  return (
    <span
      role="switch"
      aria-checked={actif}
      className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors ${
        actif ? "justify-end bg-primary" : "justify-start bg-secondary"
      }`}
    >
      <span className="h-5 w-5 rounded-full bg-background shadow-sm" />
    </span>
  )
}

export default function ParametresPage() {
  return (
    <DcouShell title="Paramètres" subtitle="Configuration de la plateforme DCOU">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Colonne principale */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Profil */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Profil</h3>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-lg font-semibold text-secondary-foreground">
                {adminProfil.initiales}
              </div>
              <div className="flex flex-1 flex-col">
                <span className="text-base font-semibold tracking-tight">{adminProfil.nom}</span>
                <span className="text-sm text-muted-foreground">{adminProfil.role}</span>
                <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {adminProfil.email}
                </span>
              </div>
              <button className="rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent">
                Modifier
              </button>
            </div>
          </section>

          {/* Préférences */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Préférences de la campagne
            </h3>
            <ul className="mt-4 flex flex-col divide-y divide-border">
              {parametresGeneraux.map((p) => (
                <li key={p.titre} className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium">{p.titre}</span>
                    <span className="text-xs text-muted-foreground">{p.description}</span>
                  </div>
                  <Toggle actif={p.actif} />
                </li>
              ))}
            </ul>
          </section>

          {/* Équipe */}
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Équipe & accès
              </h3>
              <button className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90">
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                Inviter
              </button>
            </div>
            <ul className="mt-4 flex flex-col gap-2">
              {equipeMembres.map((m) => (
                <li
                  key={m.email}
                  className="flex items-center gap-3 rounded-2xl border border-border p-3 transition-colors hover:bg-accent"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                    {m.initiales}
                  </div>
                  <div className="flex flex-1 flex-col">
                    <span className="text-sm font-medium leading-tight">{m.nom}</span>
                    <span className="text-xs text-muted-foreground">{m.role} · {m.email}</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Colonne latérale */}
        <div className="flex flex-col gap-6">
          <section className="rounded-3xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Système</h3>
            <ul className="mt-4 flex flex-col gap-1">
              {[
                { label: "Sécurité & connexion", icon: ShieldCheck },
                { label: "Langue & région", icon: Globe },
                { label: "Notifications", icon: Bell },
              ].map((item) => (
                <li key={item.label}>
                  <button className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition-colors hover:bg-accent">
                    <item.icon className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
                    <span className="flex-1 text-left">{item.label}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-border bg-card p-5">
            <p className="text-xs text-muted-foreground">Version du prototype</p>
            <p className="mt-1 text-sm font-medium">DCOU Platform v0.1 · UY1</p>
            <button className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-destructive/30 px-4 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10">
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              Se déconnecter
            </button>
          </section>
        </div>
      </div>
    </DcouShell>
  )
}
