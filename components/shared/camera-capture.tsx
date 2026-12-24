"use client"

import { useI18n } from "@/lib/i18n/client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { Camera, Loader2, X } from "lucide-react"
import { encoderCapture, type CameraCaptureMode } from "./camera-capture-image"

type Phase = "ouverture" | "direct" | "preparation" | "apercu" | "erreur"
const bouton = "inline-flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50"
const principal = "inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"

export function CameraCapture({ mode, onCapture, onSelectFile }: {
  mode: CameraCaptureMode
  onCapture: (file: File) => void
  onSelectFile: () => void
}) {
  const { t, locale } = useI18n()
  const titreId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const entreeCapture = useRef<HTMLInputElement>(null)
  const flux = useRef<MediaStream | null>(null)
  const requete = useRef(0)
  const urlApercu = useRef("")
  const [phase, setPhase] = useState<Phase>("ouverture")
  const [pret, setPret] = useState(false)
  const [erreur, setErreur] = useState("")
  const [apercu, setApercu] = useState<{ file: File; url: string } | null>(null)
  const carre = mode === "photo-identite"

  const arreterFlux = useCallback(() => {
    flux.current?.getTracks().forEach((piste) => piste.stop())
    flux.current = null
    if (video.current) video.current.srcObject = null
  }, [])

  const nettoyer = useCallback(() => {
    requete.current += 1
    arreterFlux()
    if (urlApercu.current) URL.revokeObjectURL(urlApercu.current)
    urlApercu.current = ""
  }, [arreterFlux])

  useEffect(() => nettoyer, [nettoyer])

  const fermer = () => {
    nettoyer()
    if (typeof dialog.current?.close === "function") dialog.current.close()
    else dialog.current?.removeAttribute("open")
    setApercu(null)
  }

  const afficherErreur = (message: string) => {
    setErreur(message)
    setPhase("erreur")
  }

  const demarrer = async () => {
    nettoyer()
    const demande = requete.current
    setPhase("ouverture")
    setPret(false)
    setErreur("")
    setApercu(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      afficherErreur(t("La caméra en direct n’est pas disponible dans ce navigateur.", "Live camera access is not available in this browser."))
      return
    }

    try {
      const actif = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: carre ? "user" : "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
      if (demande !== requete.current || !video.current) {
        actif.getTracks().forEach((piste) => piste.stop())
        return
      }

      flux.current = actif
      const element = video.current
      element.srcObject = actif
      actif.getVideoTracks().forEach((piste) => piste.addEventListener("ended", () => {
        if (demande !== requete.current || flux.current !== actif) return
        arreterFlux()
        afficherErreur(t("La caméra a été déconnectée. Vous pouvez réessayer ou choisir un fichier.", "The camera disconnected. Try again or choose a file."))
      }, { once: true }))
      setPhase("direct")
      await element.play()
      if (demande === requete.current && flux.current === actif && element.videoWidth && element.videoHeight) setPret(true)
    } catch (e) {
      if (demande !== requete.current) return
      arreterFlux()
      afficherErreur(e instanceof DOMException && e.name === "NotAllowedError"
        ? t("L’accès à la caméra n’a pas été autorisé.", "Camera access was denied.")
        : t("Impossible d’ouvrir la caméra. Vérifiez qu’elle est disponible ou choisissez un fichier.", "Couldn't open the camera. Check that it's available or choose a file."))
    }
  }

  const afficherApercu = (file: File) => {
    const url = URL.createObjectURL(file)
    urlApercu.current = url
    setApercu({ file, url })
    setPhase("apercu")
  }

  const prendrePhoto = async () => {
    const element = video.current
    if (!element || !flux.current || !pret) return
    const demande = requete.current
    setPhase("preparation")
    try {
      const image = encoderCapture(element, element.videoWidth, element.videoHeight, mode, locale)
      arreterFlux()
      const file = await image
      if (demande === requete.current) afficherApercu(file)
    } catch (e) {
      if (demande !== requete.current) return
      arreterFlux()
      afficherErreur(e instanceof Error ? e.message : t("Impossible de prendre la photo.", "Couldn't take the photo."))
    }
  }

  const lireCapture = async (file?: File) => {
    if (!file) return
    nettoyer()
    const demande = requete.current
    setPhase("preparation")
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      if (demande !== requete.current) return
      const resultat = carre ? await encoderCapture(image, image.naturalWidth, image.naturalHeight, mode, locale) : file
      if (demande === requete.current) afficherApercu(resultat)
    } catch (e) {
      if (demande !== requete.current) return
      afficherErreur(e instanceof Error && !(e instanceof DOMException) ? e.message : t("L’image est illisible. Choisissez un fichier JPG ou PNG.", "Couldn't read the image. Choose a JPG or PNG file."))
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (typeof dialog.current?.showModal === "function") {
            dialog.current.showModal()
            void demarrer()
          } else {
            dialog.current?.setAttribute("open", "")
            afficherErreur(t("La caméra en direct n’est pas disponible dans ce navigateur.", "Live camera access is not available in this browser."))
            entreeCapture.current?.click()
          }
        }}
        className="flex items-center justify-center gap-2 rounded-xl border border-border py-3 text-xs font-medium text-foreground hover:bg-secondary"
      >
        <Camera className="h-4 w-4" aria-hidden="true" />
        {t("Prendre une photo", "Take a photo")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titreId}
        onCancel={(e) => {
          e.preventDefault()
          fermer()
        }}
        className="fixed inset-0 z-50 m-auto max-h-[90dvh] w-11/12 max-w-lg overflow-y-auto rounded-2xl border border-border bg-background p-4 text-foreground shadow-xl backdrop:bg-black/65 [&:not([open])]:hidden"
      >
        <input
          ref={entreeCapture}
          type="file"
          accept="image/jpeg,image/png"
          capture={carre ? "user" : "environment"}
          className="hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            e.currentTarget.value = ""
            void lireCapture(file)
          }}
        />
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id={titreId} className="text-base font-semibold">{carre ? t("Photo d’identité 4×4", "4 × 4 ID photo") : t("Photographier le document", "Photograph the document")}</h2>
            <button type="button" className={bouton} onClick={fermer} aria-label={t("Fermer la caméra", "Close camera")}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            {carre ? t("Placez le visage et les épaules dans le carré, regardez de face et choisissez un fond clair uniforme et un bon éclairage.", "Frame your face and shoulders inside the square. Look straight ahead and use good lighting and a plain, light background.") : t("Placez tout le document dans le cadre. Évitez les reflets et vérifiez que le texte est net.", "Fit the entire document in the frame. Avoid glare and check that the text is sharp.")}
          </p>
          <div hidden={phase !== "direct"} className="relative mx-auto w-full max-w-[min(100%,55dvh)] overflow-hidden rounded-xl bg-black">
            <video
              ref={video}
              autoPlay
              playsInline
              muted
              onCanPlay={() => setPret(true)}
              className={carre ? "aspect-square w-full object-cover" : "aspect-[4/3] w-full object-contain"}
            />
            {carre && <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl border-[3px] border-white shadow-[inset_0_0_0_1px_#000]" />}
          </div>
          {phase === "apercu" && apercu && (
            <img src={apercu.url} alt={t("Aperçu de la photo prise", "Photo preview")} className="mx-auto max-h-[55dvh] max-w-full rounded-xl object-contain" />
          )}
          {(phase === "ouverture" || phase === "preparation") && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {phase === "ouverture" ? t("Autorisez l’accès à la caméra si votre navigateur vous le demande.", "Allow camera access if prompted by your browser.") : t("Préparation de l’aperçu…", "Preparing preview…")}
            </p>
          )}
          {phase === "erreur" && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
          <div className="flex flex-wrap gap-2">
            {phase === "direct" && (
              <button type="button" className={principal} disabled={!pret} onClick={prendrePhoto}>
                <Camera className="h-4 w-4" aria-hidden="true" />{t(" Capturer", " Capture")}
              </button>
            )}
            {phase === "apercu" && apercu && (
              <button type="button" className={principal} onClick={() => {
                fermer()
                onCapture(apercu.file)
              }}>
                {t("Utiliser cette photo", "Use this photo")}
              </button>
            )}
            {(phase === "apercu" || phase === "erreur") && (
              <button type="button" className={bouton} onClick={demarrer}>
                {phase === "apercu" ? t("Reprendre la photo", "Retake photo") : t("Réessayer la caméra", "Retry camera")}
              </button>
            )}
            {phase === "erreur" && (
              <>
                <button type="button" className={bouton} onClick={() => entreeCapture.current?.click()}>
                  {t("Utiliser l’appareil photo du téléphone", "Use phone camera")}
                </button>
                <button type="button" className={bouton} onClick={() => {
                  fermer()
                  onSelectFile()
                }}>
                  {t("Choisir un fichier", "Choose a file")}
                </button>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}
