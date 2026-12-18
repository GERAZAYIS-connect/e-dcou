"use client"

import { useRef, useState } from "react"
import { Upload, FileText, CheckCircle2, X, Loader2, Sparkles } from "lucide-react"

export interface FileUploaderProps {
  id: string
  label: string
  description?: string
  accept?: string
  maxSizeText?: string
  obligatoire?: boolean
  ocrBadge?: boolean
  fileName?: string | null
  isUploading?: boolean
  onUpload?: (file: File) => void
  onRemove?: () => void
  className?: string
}

export function FileUploader({
  id,
  label,
  description,
  accept = "PDF, JPG, PNG",
  maxSizeText = "10 Mo",
  obligatoire = false,
  ocrBadge = false,
  fileName,
  isUploading = false,
  onUpload,
  onRemove,
  className = "",
}: FileUploaderProps) {
  const [dragOver, setDragOver] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const [erreur, setErreur] = useState("")
  const maxOctets = (parseFloat(maxSizeText) || 10) * 1024 * 1024
  const extensions = accept.split(",").map((e) => e.trim().toLowerCase().replace("jpg", "jpe?g"))

  const choisir = (file?: File | null) => {
    if (!file) return
    if (!new RegExp(`\\.(${extensions.join("|")})$`, "i").test(file.name)) {
      setErreur(`Format non accepté (${accept}).`)
    } else if (file.size > maxOctets) {
      setErreur(`Fichier trop volumineux (max ${maxSizeText}).`)
    } else {
      setErreur("")
      onUpload?.(file)
    }
  }

  return (
    <div
      className={`relative flex flex-col gap-2 rounded-2xl border transition-all p-4 ${
        fileName
          ? "border-primary/40 bg-primary/5"
          : dragOver
          ? "border-primary bg-accent"
          : "border-border bg-card hover:border-border/80"
      } ${className}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        choisir(e.dataTransfer.files[0])
      }}
    >
      <input
        ref={inputRef}
        id={`file-${id}`}
        type="file"
        className="hidden"
        accept={accept.split(",").map((e) => `.${e.trim().toLowerCase()}`).join(",")}
        onChange={(e) => {
          choisir(e.target.files?.[0])
          e.target.value = ""
        }}
      />
      {/* Header Info */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{label}</span>
            {obligatoire && (
              <span className="rounded-full bg-destructive/10 px-2 py-0.2 text-[10px] font-medium text-destructive">
                Requis
              </span>
            )}
            {ocrBadge && (
              <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.2 text-[10px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" />
                OCR Auto
              </span>
            )}
          </div>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>

        <span className="text-[11px] text-muted-foreground whitespace-nowrap">
          {accept} · max {maxSizeText}
        </span>
      </div>

      {/* Upload State / Actions */}
      {isUploading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-background py-4 text-xs font-medium text-primary">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Téléversement et analyse en cours…</span>
        </div>
      ) : fileName ? (
        <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-4 w-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="truncate text-xs font-medium">{fileName}</span>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-primary" /> Fichier validé
              </span>
            </div>
          </div>

          <button
            onClick={onRemove}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label="Supprimer le fichier"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary/40 py-3.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-secondary hover:text-foreground"
        >
          <Upload className="h-4 w-4" />
          <span>Sélectionner ou déposer le fichier</span>
        </button>
      )}
      {erreur && <p className="text-xs text-destructive">{erreur}</p>}
    </div>
  )
}
