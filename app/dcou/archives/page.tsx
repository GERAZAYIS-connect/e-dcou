"use client"

import { useState } from "react"
import { DcouShell } from "@/components/dcou-shell"
import { useArchives, useSession } from "@/lib/client/stores"
import { categoriesArchives, type ARCHIVE_CATEGORIES } from "@/lib/types"
import { errorMessage } from "@/lib/client/api"
import { useI18n } from "@/lib/i18n/client"
import { StatKpiCard } from "@/components/shared/stat-kpi-card"
import { ModalDialog } from "@/components/shared/modal-dialog"
import { ActionNotification } from "@/components/shared/action-notification"
import { FileUploader } from "@/components/shared/file-uploader"
import { EmptyState } from "@/components/shared/empty-state"
import { Field, inputClass, PrimaryButton } from "@/components/shared/form"
import { Archive, Download, FileText, Search, Upload } from "lucide-react"

const anneeCourante = new Date().getFullYear()
const annees = Array.from({ length: 6 }, (_, i) => String(anneeCourante - i))
const categoriesEn: Record<(typeof ARCHIVE_CATEGORIES)[number], string> = {
  Attribution: "Housing allocation",
  "Procès-verbal": "Meeting minutes",
  Paiement: "Payments",
  Correspondance: "Correspondence",
  RH: "HR",
  Infrastructure: "Facilities",
}

export default function ArchivesPage() {
  const { t } = useI18n()
  const categorieLabel = (categorie: string) =>
    t(categorie, Object.hasOwn(categoriesEn, categorie) ? categoriesEn[categorie as keyof typeof categoriesEn] : categorie)
  const { archives, verser } = useArchives()
  const { user } = useSession()
  // Chaque rôle ne consulte et ne verse que les catégories qui le concernent.
  const categories = categoriesArchives(user?.role)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState("")
  const [filtreCat, setFiltreCat] = useState("Tous")
  const [filtreAnnee, setFiltreAnnee] = useState("Toutes")
  const [form, setForm] = useState({ nom: "", categorie: "", annee: annees[0] })
  const [fichier, setFichier] = useState<File | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [retour, setRetour] = useState<{ type: "success" | "error"; message: string } | null>(null)

  const q = search.toLowerCase().trim()
  const filtered = archives.filter(
    (a) =>
      (filtreCat === "Tous" || a.categorie === filtreCat) &&
      (filtreAnnee === "Toutes" || a.annee === filtreAnnee) &&
      (!q || a.nom.toLowerCase().includes(q) || a.auteur.toLowerCase().includes(q) || a.id.toLowerCase().includes(q)),
  )
  const disponibles = archives.filter((a) => a.fileId).length

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fichier) return
    setEnvoi(true)
    try {
      await verser({ ...form, categorie: form.categorie || categories[0], file: fichier })
      setShowForm(false)
      setForm({ ...form, nom: "" })
      setFichier(null)
      setRetour({ type: "success", message: t("Document versé aux archives.", "Document archived.") })
    } catch (err) {
      setRetour({ type: "error", message: errorMessage(err) })
    }
    setEnvoi(false)
  }

  return (
    <DcouShell title={t("Archives administratives", "Administrative archives")} subtitle={t("Documents numérisés, recherche et téléchargement", "Search and download digitised documents")}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatKpiCard label={t("Documents référencés", "Listed documents")} valeur={archives.length} icon={Archive} />
        <StatKpiCard label={t("Fichiers téléchargeables", "Downloadable files")} valeur={disponibles} icon={Download} />
        <StatKpiCard label={t("Catégories", "Categories")} valeur={new Set(archives.map((a) => a.categorie)).size} />
        <StatKpiCard label={t("Années couvertes", "Years covered")} valeur={new Set(archives.map((a) => a.annee)).size} />
      </section>

      {retour && <ActionNotification type={retour.type} message={retour.message} onDismiss={() => setRetour(null)} />}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            type="search"
            placeholder={t("Rechercher un document, un auteur, une référence…", "Search by document, author or reference…")}
            aria-label={t("Rechercher dans les archives", "Search archives")}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <select
          value={filtreAnnee}
          onChange={(e) => setFiltreAnnee(e.target.value)}
          aria-label={t("Filtrer par année", "Filter by year")}
          className="rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none"
        >
          <option value="Toutes">{t("Toutes", "All years")}</option>
          {[...new Set(archives.map((a) => a.annee))].sort().reverse().map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <PrimaryButton onClick={() => setShowForm(true)}>
          <Upload className="h-4 w-4" strokeWidth={1.75} />
          {t("Verser un document", "Archive a document")}
        </PrimaryButton>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto">
        {["Tous", ...categories].map((c) => {
          const count = c === "Tous" ? archives.length : archives.filter((a) => a.categorie === c).length
          return (
            <button
              key={c}
              onClick={() => setFiltreCat(c)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                filtreCat === c ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-accent"
              }`}
            >
              {c === "Tous" ? t("Tous", "All") : categorieLabel(c)}
              <span className="opacity-70">{count}</span>
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Archive} title={t("Aucun document", "No documents")} description={t("Aucune archive ne correspond à cette recherche.", "No archived documents match this search.")} />
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 lg:p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                <FileText className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium leading-tight">{a.nom}</span>
                <span className="text-xs text-muted-foreground">
                  {a.id} · {categorieLabel(a.categorie)} · {a.date} · {a.auteur} · {a.format}{" "}
                  {t(a.taille, a.taille.replace(/^(\d+(?:,\d+)?) (Ko|Mo)$/, (_, nombre, unite) =>
                    `${nombre.replace(",", ".")} ${unite === "Ko" ? "KB" : "MB"}`))}
                </span>
              </div>
              {a.fileId ? (
                <a
                  href={`/api/files/${a.fileId}?download=1`}
                  aria-label={t(`Télécharger ${a.nom}`, `Download ${a.nom}`)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-accent"
                >
                  <Download className="h-4 w-4" strokeWidth={1.75} />
                </a>
              ) : (
                <span
                  title={t("Référence importée de l'ancien registre : le fichier n'a pas encore été numérisé", "Reference imported from the old register; the file has not been digitised yet")}
                  className="shrink-0 rounded-full bg-secondary px-2 py-1 text-[10px] font-medium text-muted-foreground"
                >
                  {t("Non numérisé", "Not digitised")}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <ModalDialog isOpen={showForm} onClose={() => setShowForm(false)} title={t("Verser un document aux archives", "Archive a document")}>
        <form onSubmit={soumettre} className="flex flex-col gap-3 py-1">
          <Field label={t("Intitulé du document", "Document title")}>
            <input
              required
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              placeholder={t("Ex : PV Commission d'attribution — octobre", "E.g. Housing committee minutes — October")}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Catégorie", "Category")}>
              <select
                value={form.categorie || categories[0]}
                onChange={(e) => setForm({ ...form, categorie: e.target.value })}
                className={inputClass}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{categorieLabel(c)}</option>
                ))}
              </select>
            </Field>
            <Field label={t("Année", "Year")}>
              <select value={form.annee} onChange={(e) => setForm({ ...form, annee: e.target.value })} className={inputClass}>
                {annees.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </Field>
          </div>
          <FileUploader
            id="archive"
            label={t("Fichier", "File")}
            accept="PDF, JPG, PNG, DOCX, XLSX"
            maxSizeText={t("10 Mo", "10 MB")}
            obligatoire
            fileName={fichier?.name}
            onUpload={setFichier}
            onRemove={() => setFichier(null)}
          />
          <PrimaryButton type="submit" disabled={!fichier || envoi} className="mt-1">
            {envoi ? t("Envoi…", "Uploading…") : t("Verser aux archives", "Archive document")}
          </PrimaryButton>
        </form>
      </ModalDialog>
    </DcouShell>
  )
}
