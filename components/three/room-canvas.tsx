"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import {
  Bed,
  DoorClosed,
  RotateCw,
  Sparkles,
  Check,
  UserCheck,
  Shield,
  Maximize2,
  ShowerHead,
  Eye,
  Layers,
} from "lucide-react"
import { useI18n } from "@/lib/i18n/client"

interface RoomCanvas3DProps {
  roomNumber?: string
  roomType?: "Commune" | "Individuelle"
  capacity?: number
  occupied?: number
  className?: string
  onBedSelect?: (bedNumber: 1 | 2) => void
}

type CameraView = "isometric" | "top" | "entrance" | "facade"

export function RoomCanvas3D({
  roomNumber = "G-104",
  roomType = "Commune",
  capacity = 2,
  occupied = 1,
  className = "",
  onBedSelect,
}: RoomCanvas3DProps) {
  const { t } = useI18n()
  const containerRef = useRef<HTMLDivElement>(null)
  const [isRotating, setIsRotating] = useState(false)
  const [activeBed, setActiveBed] = useState<1 | 2>(1)
  const [cameraView, setCameraView] = useState<CameraView>("isometric")
  const [showDimensions, setShowDimensions] = useState(true)
  const places = roomType === "Individuelle" ? 1 : Math.min(2, Math.max(1, capacity))
  const occupiedCount = Math.min(places, Math.max(0, occupied))
  const litActif = places > 1 ? activeBed : 1

  const handleBedClick = (bed: 1 | 2) => {
    if (bed > places) return
    setActiveBed(bed)
    if (onBedSelect) onBedSelect(bed)
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const width = container.clientWidth || 600
    const height = container.clientHeight || 400

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x0e0e12, 0.015)

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100)

    // Position camera based on view preset
    if (cameraView === "top") {
      camera.position.set(0.001, 8.5, 0)
      camera.lookAt(0, 0, 0)
    } else if (cameraView === "entrance") {
      camera.position.set(0, 3.2, -5.8)
      camera.lookAt(0, 1.2, 0.5)
    } else if (cameraView === "facade") {
      camera.position.set(0, 3.2, 5.8)
      camera.lookAt(0, 1.2, -0.5)
    } else {
      // Isometric 3D
      camera.position.set(5.8, 6.2, 6.2)
      camera.lookAt(0, 0.8, 0)
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    container.appendChild(renderer.domElement)

    // --- ÉCLAIRAGE ARCHITECTURAL ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.3)
    scene.add(ambientLight)

    const sunLight = new THREE.DirectionalLight(0xfff5e6, 2.2)
    sunLight.position.set(4, 8, 5)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.width = 1024
    sunLight.shadow.mapSize.height = 1024
    sunLight.shadow.bias = -0.0005
    scene.add(sunLight)

    const corridorLight = new THREE.PointLight(0xffe8b3, 1.4, 8)
    corridorLight.position.set(0, 2.4, -2.4)
    scene.add(corridorLight)

    const roomGroup = new THREE.Group()
    scene.add(roomGroup)

    // --- MATÉRIAUX CALIBRÉS ---
    const floorTileMat = new THREE.MeshStandardMaterial({
      color: 0xeae6dc,
      roughness: 0.4,
      metalness: 0.05,
    })

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf4f1e8,
      roughness: 0.8,
    })

    const concreteWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.05,
    })

    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: 0x3d2b1f,
      roughness: 0.6,
    })

    const woodWarmMat = new THREE.MeshStandardMaterial({
      color: 0x6e4a2d,
      roughness: 0.5,
    })

    const metalChromeMat = new THREE.MeshStandardMaterial({
      color: 0xdde2e8,
      metalness: 0.9,
      roughness: 0.15,
    })

    const tileShowerMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4e8,
      roughness: 0.3,
    })

    const frostedGlassMat = new THREE.MeshStandardMaterial({
      color: 0xa8c5d1,
      transparent: true,
      opacity: 0.45,
      roughness: 0.2,
    })

    // --- 1. SOL 4.0m x 4.0m ---
    const roomW = 4.0
    const roomD = 4.0
    const roomH = 2.8

    const floorGeo = new THREE.BoxGeometry(roomW, 0.15, roomD)
    const floor = new THREE.Mesh(floorGeo, floorTileMat)
    floor.position.y = -0.075
    floor.receiveShadow = true
    roomGroup.add(floor)

    // Grille de carrelage 50x50cm
    const tileGrid = new THREE.GridHelper(roomW, 8, 0xc4c0b4, 0xdcd8cc)
    tileGrid.position.y = 0.005
    roomGroup.add(tileGrid)

    // Plinthes murales
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.6 })
    const plinthN = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.08, 0.03), plinthMat)
    plinthN.position.set(0, 0.04, -roomD / 2 + 0.015)
    roomGroup.add(plinthN)

    // --- 2. MUR NORD (COULOIR CENTRAL + PORTE D'ENTRÉE AU MILIEU) ---
    // Section mur gauche de porte
    const wallNorthLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, roomH, 0.15), wallMat)
    wallNorthLeft.position.set(-1.25, roomH / 2, -roomD / 2)
    wallNorthLeft.castShadow = true
    wallNorthLeft.receiveShadow = true
    roomGroup.add(wallNorthLeft)

    // Section mur droite de porte
    const wallNorthRight = new THREE.Mesh(new THREE.BoxGeometry(1.5, roomH, 0.15), wallMat)
    wallNorthRight.position.set(1.25, roomH / 2, -roomD / 2)
    wallNorthRight.castShadow = true
    wallNorthRight.receiveShadow = true
    roomGroup.add(wallNorthRight)

    // Imposte au-dessus de la porte
    const wallNorthTop = new THREE.Mesh(new THREE.BoxGeometry(1.0, roomH - 2.1, 0.15), wallMat)
    wallNorthTop.position.set(0, 2.1 + (roomH - 2.1) / 2, -roomD / 2)
    roomGroup.add(wallNorthTop)

    // 🚪 PORTE D'ENTRÉE AU MILIEU (Orientée directement vers le couloir central)
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.12, 0.18), woodDarkMat)
    doorFrame.position.set(0, 1.06, -roomD / 2)
    roomGroup.add(doorFrame)

    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.05, 0.05), woodWarmMat)
    doorLeaf.position.set(0, 1.04, -roomD / 2 + 0.02)
    doorLeaf.castShadow = true
    roomGroup.add(doorLeaf)

    // Poignée de porte chromée
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), metalChromeMat)
    handle.position.set(0.35, 1.0, -roomD / 2 + 0.06)
    roomGroup.add(handle)

    // Plaque numéro de chambre "G-104"
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.02), metalChromeMat)
    plate.position.set(0, 1.6, -roomD / 2 - 0.08)
    roomGroup.add(plate)

    // Extrait de couloir central éclairé derrière la porte
    const corridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, 1.6), plinthMat)
    corridorFloor.rotation.x = -Math.PI / 2
    corridorFloor.position.set(0, 0.002, -roomD / 2 - 0.8)
    roomGroup.add(corridorFloor)

    // --- 3. MURS LATÉRAUX (OUEST & EST) ---
    // Mur Ouest (Gauche)
    const wallWest = new THREE.Mesh(new THREE.BoxGeometry(0.15, roomH, roomD), wallMat)
    wallWest.position.set(-roomW / 2, roomH / 2, 0)
    wallWest.castShadow = true
    wallWest.receiveShadow = true
    roomGroup.add(wallWest)

    // Mur Est (Droit)
    const wallEast = new THREE.Mesh(new THREE.BoxGeometry(0.15, roomH, roomD), wallMat)
    wallEast.position.set(roomW / 2, roomH / 2, 0)
    wallEast.castShadow = true
    wallEast.receiveShadow = true
    roomGroup.add(wallEast)

    // --- 4. MUR SUD (FAÇADE AVEC LES 2 FENÊTRES JUMELÉES) ---
    // Mur bas de façade
    const wallSouth = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH * 0.45, 0.15), wallMat)
    wallSouth.position.set(0, (roomH * 0.45) / 2, roomD / 2)
    roomGroup.add(wallSouth)

    // Deux fenêtres à persiennes sur la façade Sud
    ;[-1.2, 1.2].forEach((winX) => {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.2), concreteWhiteMat)
      winFrame.position.set(winX, 1.65, roomD / 2)
      roomGroup.add(winFrame)

      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.0, 0.04), woodDarkMat)
      shutter.position.set(winX, 1.65, roomD / 2 + 0.06)
      roomGroup.add(shutter)

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.95), frostedGlassMat)
      glass.position.set(winX, 1.65, roomD / 2 - 0.02)
      roomGroup.add(glass)
    })

    // --- 5. ARMOIRES DE VÊTEMENTS (EN HAUT À GAUCHE & EN HAUT À DROITE PRÈS DE LA PORTE) ---
    const createWardrobe = (x: number, z: number) => {
      const armGroup = new THREE.Group()

      const wW = 1.1
      const wD = 0.85
      const wH = 2.2

      // Corps de l'armoire
      const body = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, wD), woodDarkMat)
      body.position.y = wH / 2
      body.castShadow = true
      body.receiveShadow = true
      armGroup.add(body)

      // Portes battantes avec rainure centrale
      const doorL = new THREE.Mesh(new THREE.BoxGeometry(wW * 0.48, wH * 0.94, 0.04), woodWarmMat)
      doorL.position.set(-wW * 0.24, wH / 2, wD / 2 + 0.02)
      armGroup.add(doorL)

      const doorR = new THREE.Mesh(new THREE.BoxGeometry(wW * 0.48, wH * 0.94, 0.04), woodWarmMat)
      doorR.position.set(wW * 0.24, wH / 2, wD / 2 + 0.02)
      armGroup.add(doorR)

      // Poignées métalliques
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.03), metalChromeMat)
      h1.position.set(-0.06, wH / 2, wD / 2 + 0.05)
      armGroup.add(h1)

      const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.03), metalChromeMat)
      h2.position.set(0.06, wH / 2, wD / 2 + 0.05)
      armGroup.add(h2)

      armGroup.position.set(x, 0, z)
      return armGroup
    }

    // Armoire de gauche (Haut-Gauche du schéma)
    const wardrobeLeft = createWardrobe(-roomW / 2 + 0.65, -roomD / 2 + 0.55)
    roomGroup.add(wardrobeLeft)

    // Armoire de droite (Haut-Droite du schéma), uniquement pour les chambres à deux lits
    if (places > 1) {
      const wardrobeRight = createWardrobe(roomW / 2 - 0.65, -roomD / 2 + 0.55)
      roomGroup.add(wardrobeRight)
    }

    // --- 6. LITS ÉTUDIANTS (LIT 1 EN BAS À GAUCHE & LIT 2 EN BAS À DROITE) ---
    const createStudentBed = (x: number, z: number, bedIndex: 1 | 2, isBedActive: boolean) => {
      const bGroup = new THREE.Group()

      const bW = 1.05
      const bL = 1.95
      const bH = 0.42

      // Cadre de lit en bois
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bL), woodWarmMat)
      frame.position.y = bH / 2
      frame.castShadow = true
      frame.receiveShadow = true
      bGroup.add(frame)

      // Tête de lit
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(bW, 0.85, 0.08), woodDarkMat)
      headboard.position.set(0, 0.42, bL / 2 - 0.04)
      headboard.castShadow = true
      bGroup.add(headboard)

      // Matelas
      const matColor = isBedActive ? 0xf8f8fa : 0xd8d8e0
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(bW * 0.94, 0.22, bL * 0.94),
        new THREE.MeshStandardMaterial({ color: matColor, roughness: 0.6 })
      )
      mattress.position.y = bH + 0.11
      mattress.castShadow = true
      bGroup.add(mattress)

      // Oreiller
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(bW * 0.7, 0.12, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      )
      pillow.position.set(0, bH + 0.26, bL / 2 - 0.35)
      bGroup.add(pillow)

      // Drap / Couverture d'étudiant
      const sheetColor = bedIndex === 1 ? (isBedActive ? 0x2563eb : 0x1e3a8a) : isBedActive ? 0x059669 : 0x065f46
      const sheet = new THREE.Mesh(
        new THREE.BoxGeometry(bW * 0.96, 0.1, bL * 0.65),
        new THREE.MeshStandardMaterial({ color: sheetColor, roughness: 0.7 })
      )
      sheet.position.set(0, bH + 0.22, -0.2)
      bGroup.add(sheet)

      // Pastille lumineuse d'étudiant sélectionné
      if (isBedActive) {
        const ringGeo = new THREE.RingGeometry(0.2, 0.28, 32)
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
        const ring = new THREE.Mesh(ringGeo, ringMat)
        ring.rotation.x = -Math.PI / 2
        ring.position.set(0, bH + 0.35, 0)
        bGroup.add(ring)
      }

      bGroup.position.set(x, 0, z)
      return bGroup
    }

    // Lit 1 (Bas-Gauche)
    const bed1 = createStudentBed(-roomW / 2 + 0.65, roomD / 2 - 1.1, 1, litActif === 1)
    roomGroup.add(bed1)

    // Lit 2 (Bas-Droite), uniquement si la chambre compte deux places
    if (places > 1) {
      const bed2 = createStudentBed(roomW / 2 - 0.65, roomD / 2 - 1.1, 2, litActif === 2)
      roomGroup.add(bed2)
    }

    // --- 7. CABINE DE DOUCHE INTÉGRÉE (1.3m x 1.0m AU MILIEU ENTRE LES DEUX LITS) ---
    const showerGroup = new THREE.Group()
    const sW = 1.3 // 1.3m de largeur
    const sD = 1.0 // 1.0m de profondeur
    const sH = 2.2 // 2.2m de hauteur

    // Receveur de douche au sol
    const showerTray = new THREE.Mesh(new THREE.BoxGeometry(sW, 0.1, sD), tileShowerMat)
    showerTray.position.set(0, 0.05, 0)
    showerTray.receiveShadow = true
    showerGroup.add(showerTray)

    // Bonde d'évacuation
    const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), metalChromeMat)
    drain.position.set(0, 0.11, 0)
    showerGroup.add(drain)

    // Mur de fond de douche (contre le mur Sud de façade)
    const showerBackWall = new THREE.Mesh(new THREE.BoxGeometry(sW, sH, 0.08), tileShowerMat)
    showerBackWall.position.set(0, sH / 2, sD / 2 - 0.04)
    showerBackWall.castShadow = true
    showerGroup.add(showerBackWall)

    // Cloison latérale gauche de douche (entre Douche et Lit 1)
    const showerWallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, sH, sD), wallMat)
    showerWallLeft.position.set(-sW / 2 + 0.04, sH / 2, 0)
    showerWallLeft.castShadow = true
    showerGroup.add(showerWallLeft)

    // Cloison latérale droite de douche (entre Douche et Lit 2)
    const showerWallRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, sH, sD), wallMat)
    showerWallRight.position.set(sW / 2 - 0.04, sH / 2, 0)
    showerWallRight.castShadow = true
    showerGroup.add(showerWallRight)

    // Porte vitrée dépolie frontale
    const showerGlassDoor = new THREE.Mesh(new THREE.BoxGeometry(sW * 0.85, sH * 0.9, 0.03), frostedGlassMat)
    showerGlassDoor.position.set(0, sH * 0.48, -sD / 2 + 0.03)
    showerGroup.add(showerGlassDoor)

    // Pommeau de douche chromé
    const showerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 8), metalChromeMat)
    showerPole.position.set(0, 1.4, sD / 2 - 0.15)
    showerGroup.add(showerPole)

    const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16), metalChromeMat)
    showerHead.position.set(0, 1.95, sD / 2 - 0.25)
    showerHead.rotation.x = 0.3
    showerGroup.add(showerHead)

    // Positionnement de la douche en bas au centre (contre le mur Sud)
    showerGroup.position.set(0, 0, roomD / 2 - sD / 2)
    roomGroup.add(showerGroup)

    // Interaction de rotation à la souris
    let isDragging = false
    let prevMouseX = 0

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true
      prevMouseX = e.clientX
    }

    const onMouseUp = () => {
      isDragging = false
    }

    const onMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const delta = e.clientX - prevMouseX
        roomGroup.rotation.y += delta * 0.008
        prevMouseX = e.clientX
      }
    }

    const dom = renderer.domElement
    dom.addEventListener("mousedown", onMouseDown)
    window.addEventListener("mouseup", onMouseUp)
    dom.addEventListener("mousemove", onMouseMove)

    // Animation Loop
    let animId: number
    const animate = () => {
      animId = requestAnimationFrame(animate)
      if (isRotating) {
        roomGroup.rotation.y += 0.004
      }
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      dom.removeEventListener("mousedown", onMouseDown)
      window.removeEventListener("mouseup", onMouseUp)
      dom.removeEventListener("mousemove", onMouseMove)
      if (container.contains(dom)) {
        container.removeChild(dom)
      }
      renderer.dispose()
    }
  }, [cameraView, isRotating, litActif, places])

  return (
    <div className={`relative flex flex-col rounded-3xl border border-border bg-card overflow-hidden shadow-xl ${className}`}>
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/40 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-sm shadow-sm">
            {roomNumber}
          </div>
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{t("Chambre Type 4m × 4m", "Typical 4 m × 4 m room")}</span>
              <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-semibold border border-primary/20">
                {t("Schéma UY1", "UY1 plan")}
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {t(
                `Porte centrale sur couloir · ${places} ${places > 1 ? "armoires" : "armoire"} · ${places} ${places > 1 ? "lits" : "lit"} · Douche 1,3 m × 1,0 m`,
                `Central door to corridor · ${places} ${places > 1 ? "wardrobes" : "wardrobe"} · ${places} ${places > 1 ? "beds" : "bed"} · Shower 1.3 m × 1.0 m`,
              )}
            </span>
          </div>
        </div>

        {/* View Angle Selector Buttons */}
        <div className="flex items-center gap-1.5 bg-background/80 p-1 rounded-xl border border-border text-xs">
          <button
            onClick={() => setCameraView("top")}
            aria-label={t("Vue Plan", "Top view")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition-all ${
              cameraView === "top"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Layers className="h-3 w-3" />
            <span className="hidden sm:inline">{t("Vue Plan", "Top view")}</span>
          </button>
          <button
            onClick={() => setCameraView("isometric")}
            aria-label={t("Vue 3D", "3D view")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition-all ${
              cameraView === "isometric"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Eye className="h-3 w-3" />
            <span className="hidden sm:inline">{t("Vue 3D", "3D view")}</span>
          </button>
          <button
            onClick={() => setCameraView("entrance")}
            aria-label={t("Entrée", "Entrance")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition-all ${
              cameraView === "entrance"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <DoorClosed className="h-3 w-3" />
            <span className="hidden sm:inline">{t("Entrée", "Entrance")}</span>
          </button>
          <button
            onClick={() => setIsRotating(!isRotating)}
            className={`p-1.5 rounded-lg transition-all ${
              isRotating
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary"
            }`}
            title={t("Rotation 360°", "360° rotation")}
          >
            <RotateCw className={`h-3.5 w-3.5 ${isRotating ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 3D Canvas Rendering Container */}
      <div ref={containerRef} className="relative h-[360px] w-full bg-gradient-to-b from-[#111116] to-[#0a0a0d] cursor-grab active:cursor-grabbing" />

      {/* Bottom Interactive Furniture & Occupancy Cards */}
      <div className={`grid grid-cols-1 ${places > 1 ? "sm:grid-cols-3" : "sm:grid-cols-2"} gap-2.5 p-3.5 border-t border-border bg-secondary/30`}>
        {/* Lit 1 (Bas-Gauche) */}
        <button
          onClick={() => handleBedClick(1)}
          className={`flex items-center justify-between p-2.5 rounded-2xl border transition-all text-left ${
            litActif === 1
              ? "border-blue-500/80 bg-blue-500/10 shadow-sm"
              : "border-border bg-card/60 hover:border-border/80"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/20 text-blue-400 font-bold text-xs">
              {t("L1", "B1")}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-foreground">{t("Lit 1 (Gauche)", "Bed 1 (left)")}</span>
              <span className="text-[10px] text-muted-foreground">{t("Armoire 1 associée", "Assigned wardrobe 1")}</span>
            </div>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            occupiedCount >= 1 ? "bg-blue-500/20 text-blue-400" : "bg-emerald-500/20 text-emerald-400"
          }`}>
            {occupiedCount >= 1 ? t("Occupé", "Occupied") : t("Disponible", "Available")}
          </span>
        </button>

        {/* Douche 1.3m x 1.0m (Bas-Centre) */}
        <div className="flex items-center justify-between p-2.5 rounded-2xl border border-border bg-card/60 text-left">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400 font-bold text-xs">
              <ShowerHead className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-foreground">{t("Douche Intégrée", "In-room shower")}</span>
              <span className="text-[10px] text-muted-foreground">{t("1,3 m × 1,0 m · Eau courante", "1.3 m × 1.0 m · Running water")}</span>
            </div>
          </div>
          <span className="rounded-full bg-sky-500/20 text-sky-400 px-2 py-0.5 text-[10px] font-medium">
            {t("Privative", "Private")}
          </span>
        </div>

        {/* Lit 2 (Bas-Droite), masqué pour une chambre individuelle */}
        {places > 1 && (
          <button
            onClick={() => handleBedClick(2)}
            className={`flex items-center justify-between p-2.5 rounded-2xl border transition-all text-left ${
              litActif === 2
                ? "border-emerald-500/80 bg-emerald-500/10 shadow-sm"
                : "border-border bg-card/60 hover:border-border/80"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 font-bold text-xs">
                {t("L2", "B2")}
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-foreground">{t("Lit 2 (Droite)", "Bed 2 (right)")}</span>
                <span className="text-[10px] text-muted-foreground">{t("Armoire 2 associée", "Assigned wardrobe 2")}</span>
              </div>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              occupiedCount >= 2 ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-500"
            }`}>
              {occupiedCount >= 2 ? t("Occupé", "Occupied") : t("Disponible", "Available")}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}
