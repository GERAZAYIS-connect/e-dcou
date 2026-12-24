"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import { Building2, Sparkles, RotateCw, Layers, Eye, Grid, Compass, ArrowUp, ArrowRight, Box, Maximize2, DoorClosed, BedDouble } from "lucide-react"
import { useI18n } from "@/lib/i18n/client"
import { createBuildingG } from "./buildings/building-g"
import type { BuildingData, Building3DResult } from "./buildings/types"
import { RoomCanvas3D } from "./room-canvas"

export type { BuildingData }

/** Maquette de secours, alignée sur le registre UY1 (3 niveaux × 10 chambres ; Commune = 2 lits, Individuelle = 1). */
export const defaultBuildings: BuildingData[] = [
  { code: "A", name: "Bâtiment A", cite: "Ancienne Cité Universitaire", type: "Commune", occupancy: 0, totalBeds: 60, occupiedBeds: 0, levels: 3, concierge: "Mme Essomba Régine" },
  { code: "B", name: "Bâtiment B", cite: "Ancienne Cité Universitaire", type: "Commune", occupancy: 0, totalBeds: 60, occupiedBeds: 0, levels: 3, concierge: "M. Victor Onana" },
  { code: "C", name: "Bâtiment C", cite: "Ancienne Cité Universitaire", type: "Individuelle", occupancy: 0, totalBeds: 30, occupiedBeds: 0, levels: 3, concierge: "Mme Sylvie Ngo Bell" },
  { code: "L", name: "Bâtiment L", cite: "Ancienne Cité Universitaire", type: "Commune", occupancy: 0, totalBeds: 60, occupiedBeds: 0, levels: 3, concierge: "M. Bekolo Pascal" },
  { code: "D", name: "Bâtiment D", cite: "Nouvelle Cité Universitaire", type: "Commune", occupancy: 0, totalBeds: 60, occupiedBeds: 0, levels: 3, concierge: "M. Thomas Abanda" },
  { code: "E", name: "Bâtiment E", cite: "Nouvelle Cité Universitaire", type: "Individuelle", occupancy: 0, totalBeds: 30, occupiedBeds: 0, levels: 3, concierge: "Mme Brigitte Fouda" },
  { code: "G", name: "Bâtiment G", cite: "Nouvelle Cité Universitaire", type: "Commune", occupancy: 0, totalBeds: 60, occupiedBeds: 0, levels: 3, concierge: "M. Jean-Marc Manga" },
  { code: "I", name: "Bâtiment I", cite: "Nouvelle Cité Universitaire", type: "Commune", occupancy: 0, totalBeds: 60, occupiedBeds: 0, levels: 3, concierge: "Mme Hélène Nkoa" },
]

export interface CampusCanvas3DProps {
  onSelectBuilding?: (building: BuildingData | null) => void
  selectedCode?: string | null
  className?: string
  initialMode?: "all" | "isolated"
  /** Chiffres réels du registre (lits, occupation, concierge, libellés) ; à défaut, les valeurs de la maquette. */
  registre?: {
    code: string
    total: number
    occupe: number
    concierge: string
    nom?: string
    cite?: string
    type?: string
    niveaux?: number
  }[]
}

type CameraPreset = "perspective" | "top" | "side" | "front"

/**
 * Creates 3D geometry for any building (delegates G to building-g.ts)
 */
function createBuildingGroup(
  building: BuildingData,
  isSelected: boolean
): Building3DResult {
  // Delegate Building G to its dedicated detailed design file
  if (building.code === "G") {
    return createBuildingG(isSelected, building)
  }

  const group = new THREE.Group()
  const colliders: THREE.Mesh[] = []
  const materials: THREE.MeshStandardMaterial[] = []

  const totalHeight = 3.6 // 3 floors (1.2m each)
  const floorHeight = totalHeight / 3 // 1.2m per level
  const wallThickness = 0.85

  const wallMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xf0f0f5 : 0x2e2e36,
    roughness: 0.35,
    metalness: 0.25,
    emissive: isSelected ? 0x2a2a30 : 0x08080a,
  })
  materials.push(wallMat)

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.1,
    metalness: 0.9,
  })
  materials.push(windowMat)

  const slabMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xffffff : 0x444450,
    roughness: 0.5,
  })
  materials.push(slabMat)

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x1f1f26,
    roughness: 0.7,
  })
  materials.push(roofMat)

  const addWing = (w: number, d: number, posX: number, posZ: number) => {
    const wallGeo = new THREE.BoxGeometry(w, totalHeight, d)
    const wallMesh = new THREE.Mesh(wallGeo, wallMat)
    wallMesh.position.set(posX, totalHeight / 2, posZ)
    wallMesh.castShadow = true
    wallMesh.receiveShadow = true
    wallMesh.userData = { buildingData: building }
    group.add(wallMesh)
    colliders.push(wallMesh)

    for (let lvl = 0; lvl < 3; lvl++) {
      const yCenter = lvl * floorHeight + floorHeight / 2
      const isXLonger = w >= d
      const winW = isXLonger ? w * 0.88 : w + 0.04
      const winD = isXLonger ? d + 0.04 : d * 0.88
      const winGeo = new THREE.BoxGeometry(winW, 0.42, winD)
      const winMesh = new THREE.Mesh(winGeo, windowMat)
      winMesh.position.set(posX, yCenter, posZ)
      group.add(winMesh)

      if (lvl > 0) {
        const slabGeo = new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06)
        const slabMesh = new THREE.Mesh(slabGeo, slabMat)
        slabMesh.position.set(posX, lvl * floorHeight, posZ)
        group.add(slabMesh)
      }
    }

    const parapetGeo = new THREE.BoxGeometry(w + 0.1, 0.14, d + 0.1)
    const parapet = new THREE.Mesh(parapetGeo, slabMat)
    parapet.position.set(posX, totalHeight + 0.07, posZ)
    group.add(parapet)

    const innerRoofGeo = new THREE.BoxGeometry(w - 0.08, 0.05, d - 0.08)
    const innerRoof = new THREE.Mesh(innerRoofGeo, roofMat)
    innerRoof.position.set(posX, totalHeight + 0.04, posZ)
    group.add(innerRoof)
  }

  switch (building.code) {
    case "L": {
      addWing(wallThickness, 4.2, -0.7, 0)
      addWing(2.0, wallThickness, 0.3, 1.675)
      break
    }
    case "I": {
      addWing(1.1, 4.2, 0, 0)
      break
    }
    default: {
      addWing(3.4, 2.0, 0, 0)
      break
    }
  }

  const porchGeo = new THREE.BoxGeometry(0.8, 0.08, 0.6)
  const porch = new THREE.Mesh(porchGeo, slabMat)
  porch.position.set(0, 0.8, 1.85)
  group.add(porch)

  return { group, colliders, materials }
}

export function CampusCanvas3D({
  onSelectBuilding,
  selectedCode = null,
  className = "",
  initialMode = "isolated",
  registre,
}: CampusCanvas3DProps) {
  const { t } = useI18n()
  // Le registre peut contenir des bâtiments créés après le catalogue initial :
  // ils rejoignent la maquette au lieu d'être ignorés.
  const buildings = useMemo(() => {
    const parCode = new Map(defaultBuildings.map((b) => [b.code, b]))
    for (const r of registre ?? []) {
      const base = parCode.get(r.code)
      parCode.set(r.code, {
        code: r.code,
        name: r.nom ?? base?.name ?? `Bâtiment ${r.code}`,
        cite: r.cite ?? base?.cite ?? "Cité universitaire",
        type: r.type === "Individuelle" ? "Individuelle" : "Commune",
        occupancy: r.total ? Math.round((r.occupe / r.total) * 100) : 0,
        totalBeds: r.total,
        occupiedBeds: r.occupe,
        levels: r.niveaux ?? base?.levels ?? 3,
        concierge: r.concierge,
      })
    }
    return [...parCode.values()]
  }, [registre])

  const reel = (b: BuildingData): BuildingData => buildings.find((x) => x.code === b.code) ?? b

  const containerRef = useRef<HTMLDivElement>(null)
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingData | null>(
    defaultBuildings.find((b) => b.code === (selectedCode || "G")) || defaultBuildings[0]
  )
  const [viewMode, setViewMode] = useState<"all" | "isolated">(
    selectedCode === "all" ? "all" : initialMode
  )
  const [displayMode, setDisplayMode] = useState<"building" | "room">("building")
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("perspective")
  const [hoveredBuilding, setHoveredBuilding] = useState<BuildingData | null>(null)
  const [isRotating, setIsRotating] = useState(true)

  // Handle external selection changes
  useEffect(() => {
    if (selectedCode === "all") {
      setViewMode("all")
    } else if (selectedCode) {
      const match = buildings.find((b) => b.code === selectedCode)
      if (match) {
        setSelectedBuilding(match)
        setViewMode("isolated")
      }
    }
  }, [selectedCode, buildings])

  const handleSelect = (b: BuildingData | null) => {
    if (!b) {
      setViewMode("all")
      onSelectBuilding?.(null)
    } else {
      setSelectedBuilding(b)
      setViewMode("isolated")
      onSelectBuilding?.(b)
    }
  }

  const changeCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset)
    if (preset === "top") {
      setIsRotating(false) // Keep top plan stable for clear reading
    }
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const width = container.clientWidth || 700
    const height = container.clientHeight || 440

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x0e0e11, 0.018)

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100)
    
    // Position camera based on preset & mode
    if (viewMode === "isolated") {
      if (cameraPreset === "top") {
        camera.position.set(0.001, 32, 0)
        camera.lookAt(0, 0, 0)
      } else if (cameraPreset === "side") {
        camera.position.set(26, 5.5, 0)
        camera.lookAt(0, 1.8, 0)
      } else if (cameraPreset === "front") {
        camera.position.set(0, 5.5, 26)
        camera.lookAt(0, 1.8, 0)
      } else {
        // Perspective 3D
        camera.position.set(22, 16, 22)
        camera.lookAt(0, 1.2, 0)
      }
    } else {
      if (cameraPreset === "top") {
        camera.position.set(0.001, 34, 0)
        camera.lookAt(0, 0, 0)
      } else if (cameraPreset === "side") {
        camera.position.set(28, 6, 0)
        camera.lookAt(0, 1.0, 0)
      } else {
        camera.position.set(22, 18, 22)
        camera.lookAt(0, 0.5, 0)
      }
    }

    const compact = window.innerWidth < 768
    const renderer = new THREE.WebGLRenderer({ antialias: !compact, alpha: true, powerPreference: "high-performance" })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1 : 1.5))
    renderer.shadowMap.enabled = !compact
    renderer.shadowMap.type = THREE.PCFShadowMap
    container.appendChild(renderer.domElement)

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4)
    scene.add(ambientLight)

    const mainSun = new THREE.DirectionalLight(0xffffff, 2.3)
    mainSun.position.set(15, 28, 12)
    mainSun.castShadow = true
    mainSun.shadow.mapSize.width = compact ? 512 : 1024
    mainSun.shadow.mapSize.height = compact ? 512 : 1024
    mainSun.shadow.bias = -0.0008
    scene.add(mainSun)

    const fillLight = new THREE.DirectionalLight(0xb0b0c5, 0.9)
    fillLight.position.set(-15, 10, -15)
    scene.add(fillLight)

    // Ground Grid & Base
    const gridHelper = new THREE.GridHelper(
      viewMode === "isolated" ? 36 : 42,
      viewMode === "isolated" ? 36 : 42,
      0x3b3b45,
      0x181820
    )
    gridHelper.position.y = -0.01
    scene.add(gridHelper)

    const groundGeo = new THREE.PlaneGeometry(viewMode === "isolated" ? 38 : 46, viewMode === "isolated" ? 38 : 46)
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x111114,
      roughness: 0.85,
      metalness: 0.15,
    })
    const ground = new THREE.Mesh(groundGeo, groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    const campusGroup = new THREE.Group()
    scene.add(campusGroup)

    const allColliders: THREE.Mesh[] = []
    const allMaterials: { data: BuildingData; mats: THREE.MeshStandardMaterial[] }[] = []

    if (viewMode === "isolated" && selectedBuilding) {
      // 🌟 ISOLATED MODE: Render only the selected building right at center (0,0,0)
      const { group: bGroup, colliders, materials } = createBuildingGroup(selectedBuilding, true)
      bGroup.position.set(0, 0, 0)
      campusGroup.add(bGroup)
      allColliders.push(...colliders)
      allMaterials.push({ data: selectedBuilding, mats: materials })

      // Circular architectural pedestal
      const pedestalGeo = new THREE.CylinderGeometry(15.5, 16.0, 0.04, 48)
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: 0x1c1c24,
        roughness: 0.8,
      })
      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat)
      pedestal.position.set(0, 0.01, 0)
      pedestal.receiveShadow = true
      campusGroup.add(pedestal)
    } else {
      // 🌐 ALL CAMPUS MODE: Full campus layout
      const mainAvenueGeo = new THREE.BoxGeometry(26, 0.02, 1.6)
      const avenueMat = new THREE.MeshStandardMaterial({ color: 0x222228, roughness: 0.9 })
      const mainAvenue = new THREE.Mesh(mainAvenueGeo, avenueMat)
      mainAvenue.position.set(0, 0.01, -0.4)
      campusGroup.add(mainAvenue)

      const crossAvenueGeo = new THREE.BoxGeometry(1.6, 0.02, 22)
      const crossAvenue = new THREE.Mesh(crossAvenueGeo, avenueMat)
      crossAvenue.position.set(0, 0.01, 0)
      campusGroup.add(crossAvenue)

      const positionsConnues = [
        { code: "G", x: 6.5, z: 5.0 },
        { code: "I", x: 0.0, z: 5.2 },
        { code: "L", x: -6.2, z: 4.8 },
        { code: "A", x: -6.2, z: -5.0 },
        { code: "B", x: -1.8, z: -5.0 },
        { code: "C", x: 2.8, z: -5.0 },
        { code: "D", x: 7.2, z: -5.0 },
        { code: "E", x: 7.0, z: 0.0 },
      ]
      // Les bâtiments hors catalogue sont répartis sur un anneau autour du campus.
      const extras = buildings.filter((b) => !positionsConnues.some((p) => p.code === b.code))
      const buildingPositions = [
        ...positionsConnues,
        ...extras.map((b, i) => {
          const angle = -Math.PI / 2 + (i / Math.max(1, extras.length)) * Math.PI * 2
          return { code: b.code, x: Math.cos(angle) * 11.5, z: Math.sin(angle) * 11.5 }
        }),
      ]

      buildingPositions.forEach((pos) => {
        const data = buildings.find((b) => b.code === pos.code)
        if (!data) return

        const isCurrent = data.code === (selectedBuilding?.code || "G")
        const { group: bGroup, colliders, materials } = createBuildingGroup(data, isCurrent)
        bGroup.position.set(pos.x, 0, pos.z)
        campusGroup.add(bGroup)

        allColliders.push(...colliders)
        allMaterials.push({ data, mats: materials })
      })
    }

    // Raycasting & Controls
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    let isDragging = false
    let prevMouseX = 0

    const onPointerDown = (e: MouseEvent) => {
      isDragging = true
      prevMouseX = e.clientX
    }

    const onPointerUp = () => {
      isDragging = false
    }

    const onPointerMove = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

      if (isDragging) {
        const delta = e.clientX - prevMouseX
        campusGroup.rotation.y += delta * 0.007
        prevMouseX = e.clientX
      } else {
        raycaster.setFromCamera(mouse, camera)
        const intersects = raycaster.intersectObjects(allColliders)
        if (intersects.length > 0) {
          const hit = intersects[0].object
          const found = hit.userData?.buildingData as BuildingData
          if (found) {
            setHoveredBuilding(found)
            document.body.style.cursor = "pointer"
          }
        } else {
          setHoveredBuilding(null)
          document.body.style.cursor = "default"
        }
      }
    }

    const onClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

      raycaster.setFromCamera(mouse, camera)
      const intersects = raycaster.intersectObjects(allColliders)
      if (intersects.length > 0) {
        const hit = intersects[0].object
        const found = hit.userData?.buildingData as BuildingData
        if (found) {
          handleSelect(found)
        }
      }
    }

    const dom = renderer.domElement
    dom.addEventListener("mousedown", onPointerDown)
    window.addEventListener("mouseup", onPointerUp)
    dom.addEventListener("mousemove", onPointerMove)
    dom.addEventListener("click", onClick)

    // Animation Loop : 30 fps maximum, interrompue hors écran ou onglet inactif.
    let frameId = 0
    let visible = true
    let dernierRendu = 0
    const observer = new IntersectionObserver(([entree]) => { visible = entree.isIntersecting }, { rootMargin: "200px" })
    observer.observe(container)
    const animate = (temps: number) => {
      frameId = requestAnimationFrame(animate)
      if (!visible || document.hidden || temps - dernierRendu < 33) return
      dernierRendu = temps

      if (isRotating && !isDragging) {
        campusGroup.rotation.y += viewMode === "isolated" ? 0.0025 : 0.0018
      }

      if (cameraPreset === "top") {
        camera.lookAt(0, 0, 0)
      } else if (cameraPreset === "side" || cameraPreset === "front") {
        camera.lookAt(0, 1.8, 0)
      } else if (viewMode === "isolated") {
        camera.lookAt(0, 1.2, 0)
      } else {
        camera.lookAt(0, 0.8, 0)
      }

      renderer.render(scene, camera)
    }

    frameId = requestAnimationFrame(animate)

    const handleResize = () => {
      if (!container) return
      const newW = container.clientWidth
      const newH = container.clientHeight
      camera.aspect = newW / newH
      camera.updateProjectionMatrix()
      renderer.setSize(newW, newH)
    }

    window.addEventListener("resize", handleResize)

    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
      window.removeEventListener("resize", handleResize)
      dom.removeEventListener("mousedown", onPointerDown)
      window.removeEventListener("mouseup", onPointerUp)
      dom.removeEventListener("mousemove", onPointerMove)
      dom.removeEventListener("click", onClick)
      document.body.style.cursor = "default"

      allColliders.forEach((m) => m.geometry.dispose())
      allMaterials.forEach(({ mats }) => mats.forEach((mat) => mat.dispose()))
      groundGeo.dispose()
      groundMat.dispose()
      renderer.dispose()
      if (container.contains(dom)) {
        container.removeChild(dom)
      }
    }
  }, [viewMode, selectedBuilding?.code, cameraPreset, isRotating, buildings])

  const active = reel(selectedBuilding || defaultBuildings[0])
  const survole = hoveredBuilding && reel(hoveredBuilding)
  const nomBatiment = (b: BuildingData) => b.name === `Bâtiment ${b.code}` ? t(b.name, `Building ${b.code}`) : b.name
  const nomCite = (cite: string) => {
    switch (cite) {
      case "Ancienne Cité Universitaire": return t(cite, "Old University Residence")
      case "Nouvelle Cité Universitaire": return t(cite, "New University Residence")
      case "Cité universitaire": return t(cite, "University residence")
      default: return cite
    }
  }
  const niveaux = (nombre: number) => t(`${nombre} ${nombre === 1 ? "niveau" : "niveaux"}`, `${nombre} ${nombre === 1 ? "floor" : "floors"}`)

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-border bg-card p-5 ${className}`}>
      {/* Header Controls & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 z-10 relative">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-secondary text-foreground">
            <Building2 className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-tight">
              {viewMode === "isolated"
                ? t(`Structure détaillée : ${nomBatiment(active)}`, `Detailed structure: ${nomBatiment(active)}`)
                : t("Cartographie globale du campus UY1", "UY1 campus map")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {viewMode === "isolated"
                ? t(`Modèle 3D agrandi · Forme « ${active.code} » à ${niveaux(active.levels)}`, `Enlarged 3D model · Shape '${active.code}', ${niveaux(active.levels)}`)
                : t("Vue d'ensemble des cités et bâtiments", "Overview of the residences and buildings")}
            </p>
          </div>
        </div>

        {/* View Mode & Rotation Toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode(viewMode === "isolated" ? "all" : "isolated")}
            className="flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            title={t("Basculer entre vue isolée et vue d'ensemble", "Switch between the building and campus views")}
          >
            {viewMode === "isolated" ? (
              <>
                <Grid className="h-3.5 w-3.5" />
                <span>{t("Vue Campus", "Campus view")}</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>{t("Isoler bâtiment", "Isolate building")}</span>
              </>
            )}
          </button>

          <button
            onClick={() => setIsRotating(!isRotating)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
              isRotating
                ? "bg-secondary text-foreground border-border"
                : "bg-card text-muted-foreground border-border hover:bg-accent"
            }`}
            title={t("Activer/désactiver la rotation", "Toggle rotation")}
          >
            <RotateCw className={`h-3.5 w-3.5 ${isRotating ? "animate-spin" : ""}`} style={{ animationDuration: "14s" }} />
            <span>{isRotating ? t("Rotation auto", "Auto-rotate") : t("Fixe", "Static")}</span>
          </button>
        </div>
      </div>

      {/* Building Selector Pill Bar */}
      <div className="my-3 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => handleSelect(null)}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
            viewMode === "all"
              ? "bg-primary text-primary-foreground shadow-sm font-semibold"
              : "border border-border bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
          }`}
        >
          🌐 {t("Vue d'ensemble", "Overview")}
        </button>

        {buildings.map((b) => {
          const isCurrent = viewMode === "isolated" && active.code === b.code
          return (
            <button
              key={b.code}
              onClick={() => handleSelect(b)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                isCurrent
                  ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                  : "border border-border bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <span className="font-bold">{b.code}</span>
              <span className="opacity-80">· {nomBatiment(b).replace(t("Bâtiment ", "Building "), "")}</span>
            </button>
          )
        })}
      </div>

      {/* Mode Switcher: 🏢 Structure du Bâtiment vs 🏠 Chambre Type (4m x 4m) */}
      <div className="mb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 p-1 bg-secondary/50 rounded-xl border border-border">
          <button
            onClick={() => setDisplayMode("building")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
              displayMode === "building"
                ? "bg-foreground text-background font-semibold shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>{t("Structure Bâtiment 3D", "3D building model")}</span>
          </button>

          <button
            onClick={() => setDisplayMode("room")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
              displayMode === "room"
                ? "bg-foreground text-background font-semibold shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BedDouble className="h-3.5 w-3.5" />
            <span>{t("Chambre Type 4m × 4m", "Typical 4 m × 4 m room")}</span>
            <span className="rounded-full bg-primary/20 text-primary px-1.5 py-0.2 text-[9px] font-bold">
              {t("Schéma", "Plan")}
            </span>
          </button>
        </div>

        {/* Camera View Angle Selector Buttons (uniquement en mode bâtiment) */}
        {displayMode === "building" && (
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              onClick={() => changeCameraPreset("perspective")}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                cameraPreset === "perspective"
                  ? "bg-foreground text-background border-foreground font-semibold shadow-xs"
                  : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Box className="h-3 w-3" />
              <span>{t("Perspective 3D", "3D perspective")}</span>
            </button>

            <button
              onClick={() => changeCameraPreset("top")}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                cameraPreset === "top"
                  ? "bg-foreground text-background border-foreground font-semibold shadow-xs"
                  : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <ArrowUp className="h-3 w-3" />
              <span>{t("Vue Plan (Haut)", "Top view")}</span>
            </button>

            <button
              onClick={() => changeCameraPreset("side")}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                cameraPreset === "side"
                  ? "bg-foreground text-background border-foreground font-semibold shadow-xs"
                  : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <ArrowRight className="h-3 w-3" />
              <span>{t("Vue de côté", "Side view")}</span>
            </button>

            <button
              onClick={() => changeCameraPreset("front")}
              className={`hidden sm:flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                cameraPreset === "front"
                  ? "bg-foreground text-background border-foreground font-semibold shadow-xs"
                  : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Maximize2 className="h-3 w-3" />
              <span>{t("Vue de face", "Front view")}</span>
            </button>
          </div>
        )}
      </div>

      {/* Conditional 3D Rendering: Chambre Type 4m x 4m OU Structure Bâtiment */}
      {displayMode === "room" ? (
        <RoomCanvas3D
          roomNumber={`${active.code}-104`}
          roomType={active.type}
          capacity={active.type === "Individuelle" ? 1 : 2}
          occupied={active.occupiedBeds > 0 ? 1 : 0}
          className="my-2"
        />
      ) : (
        /* 3D Campus / Building Canvas Container */
        <div
          ref={containerRef}
          className="relative my-2 h-72 sm:h-84 w-full rounded-2xl overflow-hidden bg-gradient-to-b from-card to-background border border-border/40"
        >
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-background/85 px-2.5 py-1 text-[11px] text-muted-foreground backdrop-blur-md border border-border/50">
            <Sparkles className="h-3 w-3" />
            <span>
              {cameraPreset === "top"
                ? t("Vue planimétrique orthogonale (vue du haut)", "Orthographic plan (top view)")
                : cameraPreset === "side"
                ? t("Vue de profil (façade latérale · 3 niveaux)", "Side profile (side façade · 3 floors)")
                : t(`Inspection 360° : ${nomBatiment(active)} · Glisser pour pivoter`, `360° view: ${nomBatiment(active)} · Drag to rotate`)}
            </span>
          </div>

          {/* Hover details in campus view */}
          {survole && viewMode === "all" && (
            <div className="pointer-events-none absolute top-3 right-3 rounded-2xl border border-border bg-card/90 px-3 py-2 text-xs shadow-lg backdrop-blur-md animate-in fade-in zoom-in-95">
              <p className="font-semibold">{nomBatiment(survole)}</p>
              <p className="text-[11px] text-muted-foreground">{nomCite(survole.cite)} · {niveaux(survole.levels)}</p>
              <div className="mt-1 flex items-center gap-2 text-[11px]">
                <span className="font-semibold text-primary">{t(`${survole.occupancy} % occupé`, `${survole.occupancy}% occupied`)}</span>
                <span>·</span>
                <span className="text-muted-foreground">{survole.occupiedBeds}/{survole.totalBeds} {t("lits", "beds")}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Selected Building Detailed Inspector Card */}
      {viewMode === "isolated" && active && (
        <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-border bg-secondary/40 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-foreground text-background font-bold text-xl shadow-sm">
                {active.code}
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold">{nomBatiment(active)}</h4>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-medium text-foreground border border-border">
                    {active.code === "G"
                      ? t("Forme 'G' 4 côtés + 2 grands arbres", "'G' shape, 4 sides + 2 large trees")
                      : active.code === "L"
                      ? t("Forme 'L'", "'L' shape")
                      : active.code === "I"
                      ? t("Ligne droite", "Straight line")
                      : t("Bâtiment standard", "Standard building")}
                  </span>
                  <span className="rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                    <Layers className="h-2.5 w-2.5" />
                    {niveaux(active.levels)}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground mt-0.5">
                  {nomCite(active.cite)} · {t("Concierge :", "Caretaker:")} {active.concierge}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs sm:border-l sm:border-border sm:pl-4">
              <div className="flex flex-col">
                <span className="text-muted-foreground">{t("Type de chambre", "Room type")}</span>
                <span className="font-medium text-foreground">
                  {active.type === "Individuelle" ? t("Chambre individuelle", "Single room") : t("Chambre commune", "Shared room")}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground">{t("Disponibilité", "Availability")}</span>
                <span className="font-semibold text-foreground">
                  {t(`${active.totalBeds - active.occupiedBeds} lits libres (${active.occupancy} %)`, `${active.totalBeds - active.occupiedBeds} beds available (${active.occupancy}%)`)}
                </span>
              </div>
            </div>
          </div>

          {/* Architectural Notes & Level Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border/50 text-[11px]">
            <div className="flex flex-col rounded-xl bg-card p-2.5 border border-border/60">
              <span className="font-semibold text-foreground">{t("Niveau 0 (RDC)", "Level 0 (ground floor)")}</span>
              <span className="text-muted-foreground">{t("Entrée avec auvent, bureau concierge, chambres 01 à 20", "Covered entrance, caretaker's office, rooms 01 to 20")}</span>
            </div>
            <div className="flex flex-col rounded-xl bg-card p-2.5 border border-border/60">
              <span className="font-semibold text-foreground">{t("Niveau 1", "Level 1")}</span>
              <span className="text-muted-foreground">{t("Chambres 21 à 40, blocs sanitaires centraux", "Rooms 21 to 40, central washrooms")}</span>
            </div>
            <div className="flex flex-col rounded-xl bg-card p-2.5 border border-border/60">
              <span className="font-semibold text-foreground">{t("Niveau 2 (Dernier étage)", "Level 2 (top floor)")}</span>
              <span className="text-muted-foreground">{t("Chambres 41 à 60, accès toiture-terrasse", "Rooms 41 to 60, roof terrace access")}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
