import * as THREE from "three"
import { BuildingData, Building3DResult } from "./types"

export const buildingGData: BuildingData = {
  code: "G",
  name: "Bâtiment G",
  cite: "Nouvelle Cité Universitaire",
  type: "Commune",
  occupancy: 84,
  totalBeds: 540,
  occupiedBeds: 454,
  levels: 3,
  concierge: "M. Jean-Marc Manga",
}

/**
 * Modèle 3D Architectural Fusionné Monolithique du Bâtiment G (Cité UY1).
 *
 * FUSION ABSOLUE DE TOUTES LES AILES :
 * 1. Murs monolithiques extrudés d'un seul bloc continu en forme 'G' (sans aucun raccord ni ligne de jointure).
 * 2. Dalles de planchers et toitures filantes continues extrudées sur l'ensemble des 3 niveaux.
 * 3. Bandeau d'acrotère en terre cuite (#be5835) d'un seul tenant sur tout le sommet du bâtiment.
 * 4. 18 fenêtres par niveau et par bloc (9 chambres x 2 fenêtres jumelées) visibles côté intérieur et extérieur.
 * 5. Tours d'escaliers UY1 scellées dans la masse avec volées zig-zag et paliers fermés.
 * 6. Nouvelle entrée architecturale majestueuse avec grand auvent, colonnes, baie vitrée et marches.
 * 7. Grande cour intérieure pavée en latérite avec pelouses et arbres d'ombrage.
 */
export function createBuildingG(
  isSelected: boolean = false,
  data: BuildingData = buildingGData
): Building3DResult {
  const group = new THREE.Group()
  const colliders: THREE.Mesh[] = []
  const materials: THREE.MeshStandardMaterial[] = []

  const totalHeight = 3.6 // 3 étages (1.2m par niveau)
  const floorHeight = 1.2
  const wallThickness = 1.05

  // --- 1. MATÉRIAUX ---
  const wallMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xf7f5ee : 0xe2ded4,
    roughness: 0.7,
    metalness: 0.05,
    emissive: isSelected ? 0x222218 : 0x000000,
  })
  materials.push(wallMat)

  const terracottaMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xd46842 : 0xbe5835,
    roughness: 0.6,
    metalness: 0.08,
    emissive: isSelected ? 0x33140a : 0x000000,
  })
  materials.push(terracottaMat)

  const concreteWhiteMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xffffff : 0xede9e1,
    roughness: 0.6,
    metalness: 0.05,
  })
  materials.push(concreteWhiteMat)

  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x3a2a1d,
    roughness: 0.85,
    metalness: 0.1,
  })
  materials.push(shutterMat)

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x141820,
    roughness: 0.1,
    metalness: 0.9,
  })
  materials.push(glassMat)

  const slabMat = new THREE.MeshStandardMaterial({
    color: 0x99948b,
    roughness: 0.75,
  })
  materials.push(slabMat)

  const roofFloorMat = new THREE.MeshStandardMaterial({
    color: 0x48443e,
    roughness: 0.9,
  })
  materials.push(roofFloorMat)

  // --- 2. GÉOMÉTRIE MONOLITHIQUE FUSIONNÉE EN FORME 'G' ---
  const blockLength = 12.0
  const stairTowerWidth = 2.0
  const doubleWingTotalLen = blockLength * 2 + stairTowerWidth // 26.0m
  const halfDoubleLen = doubleWingTotalLen / 2
  const wingDepth = blockLength + 1.6 // 13.6m
  const halfDepth = wingDepth / 2

  const xWest = -halfDepth
  const xEast = halfDepth
  const zNorth = -halfDoubleLen
  const zSouth = halfDoubleLen
  const t = wallThickness

  // Aile de retour au Sud-Ouest
  const zReturnTip = 0 // Monte jusqu'au milieu

  // Définition du contour 2D continu de la forme 'G' (Tracé fermé sans coupure)
  const createGShape = (offset: number = 0) => {
    const shape = new THREE.Shape()

    const xW = xWest - offset
    const xE = xEast + offset
    const zN = zNorth - offset
    const zS = zSouth + offset
    const zTip = zReturnTip - offset
    const inT = t + offset * 2

    // 1. Périmètre Extérieur
    shape.moveTo(xW, zN) // Bout aile Nord
    shape.lineTo(xE, zN) // Angle Nord-Est
    shape.lineTo(xE, zS) // Angle Sud-Est
    shape.lineTo(xW, zS) // Angle Sud-Ouest
    shape.lineTo(xW, zTip) // Sommet de l'aile de retour Sud-Ouest

    // 2. Épaisseur et Contour Intérieur (Cour)
    shape.lineTo(xW + inT, zTip) // Épaisseur du bout de retour
    shape.lineTo(xW + inT, zS - inT) // Intérieur Sud-Ouest
    shape.lineTo(xE - inT, zS - inT) // Intérieur Sud-Est
    shape.lineTo(xE - inT, zN + inT) // Intérieur Nord-Est
    shape.lineTo(xW, zN + inT) // Intérieur Nord-Ouest
    shape.lineTo(xW, zN) // Fermeture sur le point de départ

    return shape
  }

  // A. MURS MONOLITHIQUES FUSIONNÉS (Extrudés en 1 seul bloc 3D sans joints)
  const gWallShape = createGShape(0)
  const wallExtrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: totalHeight,
    bevelEnabled: false,
  }
  const monolithicWallGeo = new THREE.ExtrudeGeometry(gWallShape, wallExtrudeSettings)
  // Réorientation pour aligner l'extrusion verticale le long de l'axe Y
  monolithicWallGeo.rotateX(Math.PI / 2)
  monolithicWallGeo.translate(0, totalHeight, 0)

  const monolithicWallMesh = new THREE.Mesh(monolithicWallGeo, wallMat)
  monolithicWallMesh.castShadow = true
  monolithicWallMesh.receiveShadow = true
  monolithicWallMesh.userData = { buildingData: data }
  group.add(monolithicWallMesh)
  colliders.push(monolithicWallMesh)

  // B. BANDEAU D'ACROTÈRE EN TERRE CUITE CONTINU SUR TOUT LE SOMMET
  const parapetHeight = 0.36
  const parapetShape = createGShape(0.03)
  const parapetExtrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: parapetHeight,
    bevelEnabled: false,
  }
  const parapetGeo = new THREE.ExtrudeGeometry(parapetShape, parapetExtrudeSettings)
  parapetGeo.rotateX(Math.PI / 2)
  parapetGeo.translate(0, totalHeight + parapetHeight, 0)

  const parapetMesh = new THREE.Mesh(parapetGeo, terracottaMat)
  parapetMesh.castShadow = true
  group.add(parapetMesh)

  // C. DALLES DE PLANCHERS CONTINUES FILANTES (Aux niveaux 1, 2 et Toiture)
  const slabShape = createGShape(0.02)
  const slabExtrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: 0.06,
    bevelEnabled: false,
  }

  for (let lvl = 1; lvl <= 3; lvl++) {
    const slabGeo = new THREE.ExtrudeGeometry(slabShape, slabExtrudeSettings)
    slabGeo.rotateX(Math.PI / 2)
    const slabMesh = new THREE.Mesh(slabGeo, lvl === 3 ? roofFloorMat : concreteWhiteMat)
    slabMesh.position.y = lvl * floorHeight + 0.03
    slabMesh.castShadow = true
    group.add(slabMesh)
  }

  // --- 3. GÉNÉRATEUR DES 18 FENÊTRES PAR BLOC (9 CHAMBRES X 2 FENÊTRES INT & EXT) ---
  const addWindowsToSegment = (
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
    outNormalX: number,
    outNormalZ: number,
    numRooms: number = 9
  ) => {
    const isX = Math.abs(endX - startX) > Math.abs(endZ - startZ)
    const segLen = isX ? Math.abs(endX - startX) : Math.abs(endZ - startZ)
    const margin = 0.6
    const usable = segLen - margin * 2
    const roomW = usable / numRooms
    const winW = 0.38
    const winH = 0.58
    const winPairGap = roomW * 0.44

    const faces = [
      { nX: outNormalX, nZ: outNormalZ, sign: 1 }, // Face extérieure
      { nX: -outNormalX, nZ: -outNormalZ, sign: -1 }, // Face intérieure (cour)
    ]

    faces.forEach((face) => {
      for (let r = 0; r < numRooms; r++) {
        const tPos = margin + (r + 0.5) * roomW
        const rCenter = isX
          ? startX + (endX > startX ? tPos : -tPos)
          : startZ + (endZ > startZ ? tPos : -tPos)

        const rX = isX ? rCenter : startX
        const rZ = isX ? startZ : rCenter

        // Pilastre séparateur blanc
        const pilasterGeo = new THREE.BoxGeometry(0.06, totalHeight, 0.06)
        const pilaster = new THREE.Mesh(pilasterGeo, concreteWhiteMat)
        pilaster.position.set(
          rX - (isX ? roomW / 2 : 0) + face.nX * (t / 2 + 0.03),
          totalHeight / 2,
          rZ - (!isX ? roomW / 2 : 0) + face.nZ * (t / 2 + 0.03)
        )
        group.add(pilaster)

        // Les 2 fenêtres jumelées de la chambre
        const paired = [-winPairGap / 2, winPairGap / 2]

        paired.forEach((pOff) => {
          const winX = isX ? rX + pOff : rX
          const winZ = isX ? rZ : rZ + pOff

          for (let lvl = 0; lvl < 3; lvl++) {
            const winY = lvl * floorHeight + floorHeight / 2 - 0.02

            // Encadrement blanc
            const frameGeo = new THREE.BoxGeometry(
              isX ? winW : 0.06,
              winH,
              isX ? 0.06 : winW
            )
            const frame = new THREE.Mesh(frameGeo, concreteWhiteMat)
            frame.position.set(
              winX + face.nX * (t / 2 + 0.03),
              winY,
              winZ + face.nZ * (t / 2 + 0.03)
            )
            group.add(frame)

            // Volet persienne bois (jalousie)
            const shutterGeo = new THREE.BoxGeometry(
              isX ? winW - 0.06 : 0.04,
              winH - 0.06,
              isX ? 0.04 : winW - 0.06
            )
            const shutter = new THREE.Mesh(shutterGeo, shutterMat)
            shutter.position.set(
              winX + face.nX * (t / 2 + 0.045),
              winY,
              winZ + face.nZ * (t / 2 + 0.045)
            )
            group.add(shutter)

            // Appui de fenêtre saillant
            const sillGeo = new THREE.BoxGeometry(
              isX ? winW + 0.08 : 0.08,
              0.04,
              isX ? 0.08 : winW + 0.08
            )
            const sill = new THREE.Mesh(sillGeo, slabMat)
            sill.position.set(
              winX + face.nX * (t / 2 + 0.06),
              winY - winH / 2 - 0.02,
              winZ + face.nZ * (t / 2 + 0.06)
            )
            group.add(sill)
          }
        })
      }
    })
  }

  // --- IMPLANTATION DES 18 FENÊTRES SUR CHAQUE BLOC FUSIONNÉ ---
  const halfWallT = t / 2

  // 1. Aile Est - Bloc Nord (18 fenêtres int & ext)
  addWindowsToSegment(
    xEast - halfWallT,
    zNorth + 1.6,
    xEast - halfWallT,
    -stairTowerWidth / 2,
    1,
    0,
    9
  )

  // 2. Aile Est - Bloc Sud (18 fenêtres int & ext)
  addWindowsToSegment(
    xEast - halfWallT,
    stairTowerWidth / 2,
    xEast - halfWallT,
    zSouth - 1.6,
    1,
    0,
    9
  )

  // 3. Aile Nord (18 fenêtres int & ext)
  addWindowsToSegment(
    xWest + 1.6,
    zNorth + halfWallT,
    xEast - 1.6,
    zNorth + halfWallT,
    0,
    -1,
    9
  )

  // 4. Aile Sud (18 fenêtres int & ext)
  addWindowsToSegment(
    xWest + 1.6,
    zSouth - halfWallT,
    xEast - 1.6,
    zSouth - halfWallT,
    0,
    1,
    9
  )

  // 5. Aile de Retour Sud-Ouest (18 fenêtres int & ext)
  addWindowsToSegment(
    xWest + halfWallT,
    zSouth - 1.6,
    xWest + halfWallT,
    zReturnTip + 0.6,
    -1,
    0,
    9
  )

  // --- 4. TOURS D'ESCALIERS EXTÉRIEURES EN SAILLIE UY1 TOTALEMENT INTÉGRÉES ---
  const addUY1StairTower = (
    posX: number,
    posZ: number,
    orientation: "north" | "south" | "east" | "west"
  ) => {
    const towerGroup = new THREE.Group()

    const towerW = 2.0
    const towerD = 1.6
    const landingW = 1.6
    const landingD = 1.3
    const parapetH = 0.62
    const parapetThick = 0.12

    const backWallGeo = new THREE.BoxGeometry(towerW, totalHeight + 0.5, 0.3)
    const backWall = new THREE.Mesh(backWallGeo, wallMat)
    backWall.position.set(0, (totalHeight + 0.5) / 2, -towerD / 2 + 0.15)
    backWall.castShadow = true
    towerGroup.add(backWall)

    for (let r = -2; r <= 2; r++) {
      const grooveGeo = new THREE.BoxGeometry(0.035, totalHeight * 0.7, 0.035)
      const groove = new THREE.Mesh(grooveGeo, concreteWhiteMat)
      groove.position.set(r * 0.18, totalHeight * 0.45, -towerD / 2 + 0.3)
      towerGroup.add(groove)
    }

    for (let lvl = 0; lvl < 3; lvl++) {
      const lvlY = lvl * floorHeight

      const slabG = new THREE.BoxGeometry(landingW, 0.08, landingD)
      const slabM = new THREE.Mesh(slabG, slabMat)
      slabM.position.set(0, lvlY + 0.04, 0.1)
      slabM.castShadow = true
      towerGroup.add(slabM)

      if (lvl > 0) {
        const corbelGeo = new THREE.BoxGeometry(0.2, 0.35, 0.35)
        const corbel = new THREE.Mesh(corbelGeo, concreteWhiteMat)
        corbel.position.set(0, lvlY - 0.15, -0.18)
        corbel.rotation.x = -0.6
        towerGroup.add(corbel)
      }

      const frontMuretGeo = new THREE.BoxGeometry(landingW, parapetH, parapetThick)
      const frontMuret = new THREE.Mesh(frontMuretGeo, terracottaMat)
      frontMuret.position.set(0, lvlY + parapetH / 2 + 0.04, landingD / 2 + 0.1 - parapetThick / 2)
      frontMuret.castShadow = true
      towerGroup.add(frontMuret)

      const sideMuretGeo = new THREE.BoxGeometry(parapetThick, parapetH, landingD)
      const sideMuret = new THREE.Mesh(sideMuretGeo, terracottaMat)
      sideMuret.position.set(-landingW / 2 + parapetThick / 2, lvlY + parapetH / 2 + 0.04, 0.1)
      sideMuret.castShadow = true
      towerGroup.add(sideMuret)

      if (lvl < 2) {
        const rampGeo = new THREE.BoxGeometry(parapetThick * 1.1, parapetH * 0.95, 1.4)
        const ramp = new THREE.Mesh(rampGeo, terracottaMat)
        ramp.position.set(landingW / 2 - parapetThick / 2, lvlY + floorHeight / 2 + 0.3, 0.1)
        ramp.rotation.x = -0.62
        ramp.castShadow = true
        towerGroup.add(ramp)

        const numSteps = 4
        for (let s = 0; s < numSteps; s++) {
          const stepGeo = new THREE.BoxGeometry(0.65, 0.06, 0.22)
          const step = new THREE.Mesh(stepGeo, slabMat)
          const stepY = lvlY + (s + 1) * (floorHeight / (numSteps + 1))
          const stepZ = -0.28 + s * 0.22
          step.position.set(0.08, stepY, stepZ)
          step.castShadow = true
          towerGroup.add(step)
        }
      }
    }

    const canopyGeo = new THREE.BoxGeometry(landingW + 0.3, 0.16, landingD + 0.3)
    const canopy = new THREE.Mesh(canopyGeo, terracottaMat)
    canopy.position.set(0, totalHeight + 0.48, 0.1)
    canopy.castShadow = true
    towerGroup.add(canopy)

    const pillarGeo = new THREE.BoxGeometry(0.12, 0.8, 0.12)
    const pillar = new THREE.Mesh(pillarGeo, concreteWhiteMat)
    pillar.position.set(-landingW / 2 + 0.1, totalHeight + 0.1, landingD / 2 - 0.05)
    towerGroup.add(pillar)

    if (orientation === "south") towerGroup.rotation.y = 0
    if (orientation === "north") towerGroup.rotation.y = Math.PI
    if (orientation === "east") towerGroup.rotation.y = -Math.PI / 2
    if (orientation === "west") towerGroup.rotation.y = Math.PI / 2

    towerGroup.position.set(posX, 0, posZ)
    group.add(towerGroup)
  }

  // 🌟 TOURS D'ESCALIERS UY1 TOURNÉES VERS L'INTÉRIEUR DE LA COUR (Vue intérieure Photo 3)
  // 1. Tour Centrale du long bloc Est : donne directement vers la cour intérieure (vers l'Ouest)
  addUY1StairTower(xEast - t - 0.15, 0, "west")

  // 2. Tour d'angle Nord-Est : tournée vers l'intérieur de la cour (vers le Sud)
  addUY1StairTower(xEast - t - 0.1, zNorth + t + 0.6, "south")

  // 3. Tour d'angle Sud-Est : tournée vers l'intérieur de la cour (vers le Nord)
  addUY1StairTower(xEast - t - 0.1, zSouth - t - 0.6, "north")

  // 4. Tour d'angle Sud-Ouest : tournée vers l'intérieur de la cour (vers l'Est)
  addUY1StairTower(xWest + t + 0.1, zSouth - t - 0.6, "east")

  // 5. Tour d'angle Nord-Ouest : tournée vers l'intérieur de la cour (vers le Sud)
  addUY1StairTower(xWest + t + 0.1, zNorth + t + 0.6, "south")

  // --- 5. NOUVELLE ENTRÉE ARCHITECTURALE MAJESTUEUSE ---
  const addGrandMainEntrance = (posX: number, posZ: number, rotY: number = 0) => {
    const entranceGroup = new THREE.Group()

    const entranceWidth = 3.6
    const entranceDepth = 2.2
    const canopyH = 0.22

    const stepsCount = 3
    for (let st = 0; st < stepsCount; st++) {
      const stepGeo = new THREE.BoxGeometry(entranceWidth + 0.4 - st * 0.2, 0.08, entranceDepth + 0.6 - st * 0.2)
      const stepMesh = new THREE.Mesh(stepGeo, slabMat)
      stepMesh.position.set(0, 0.04 + st * 0.08, 0)
      stepMesh.receiveShadow = true
      entranceGroup.add(stepMesh)
    }

    const colGeo = new THREE.CylinderGeometry(0.12, 0.15, floorHeight * 0.95, 16)
    const col1 = new THREE.Mesh(colGeo, concreteWhiteMat)
    col1.position.set(-entranceWidth / 2 + 0.35, floorHeight * 0.48, entranceDepth / 2 - 0.2)
    col1.castShadow = true
    entranceGroup.add(col1)

    const col2 = new THREE.Mesh(colGeo, concreteWhiteMat)
    col2.position.set(entranceWidth / 2 - 0.35, floorHeight * 0.48, entranceDepth / 2 - 0.2)
    col2.castShadow = true
    entranceGroup.add(col2)

    const canopyG = new THREE.BoxGeometry(entranceWidth + 0.6, canopyH, entranceDepth + 0.4)
    const canopyM = new THREE.Mesh(canopyG, terracottaMat)
    canopyM.position.set(0, floorHeight * 0.98, 0.1)
    canopyM.castShadow = true
    entranceGroup.add(canopyM)

    const trimGeo = new THREE.BoxGeometry(entranceWidth + 0.64, 0.05, entranceDepth + 0.44)
    const trim = new THREE.Mesh(trimGeo, concreteWhiteMat)
    trim.position.set(0, floorHeight * 0.98 + canopyH / 2 + 0.025, 0.1)
    entranceGroup.add(trim)

    const doorFrameGeo = new THREE.BoxGeometry(2.4, floorHeight * 0.8, 0.12)
    const doorFrame = new THREE.Mesh(doorFrameGeo, concreteWhiteMat)
    doorFrame.position.set(0, floorHeight * 0.44, -entranceDepth / 2 + 0.1)
    entranceGroup.add(doorFrame)

    const glassDoorGeo = new THREE.BoxGeometry(2.1, floorHeight * 0.72, 0.05)
    const glassDoor = new THREE.Mesh(glassDoorGeo, glassMat)
    glassDoor.position.set(0, floorHeight * 0.44, -entranceDepth / 2 + 0.12)
    entranceGroup.add(glassDoor)

    const centerPostGeo = new THREE.BoxGeometry(0.06, floorHeight * 0.72, 0.07)
    const centerPost = new THREE.Mesh(centerPostGeo, concreteWhiteMat)
    centerPost.position.set(0, floorHeight * 0.44, -entranceDepth / 2 + 0.13)
    entranceGroup.add(centerPost)

    const signGeo = new THREE.BoxGeometry(2.0, 0.25, 0.05)
    const signMat = new THREE.MeshStandardMaterial({ color: 0x1a1a24, metalness: 0.5, roughness: 0.3 })
    const sign = new THREE.Mesh(signGeo, signMat)
    sign.position.set(0, floorHeight * 0.98 + canopyH / 2 + 0.2, 0.3)
    entranceGroup.add(sign)

    entranceGroup.rotation.y = rotY
    entranceGroup.position.set(posX, 0, posZ)
    group.add(entranceGroup)
  }

  // Entrée principale scellée à l'extrémité de l'aile de retour Ouest
  addGrandMainEntrance(xWest, zReturnTip - 0.2, -Math.PI / 2)

  // --- 6. GRANDE COUR INTÉRIEURE PAYSAGÉE EN LATÉRITE ---
  const courtyardPavGeo = new THREE.PlaneGeometry(wingDepth * 1.8, doubleWingTotalLen - 3.2)
  const pavingMat = new THREE.MeshStandardMaterial({
    color: 0x824436,
    roughness: 0.85,
  })
  const courtyardFloor = new THREE.Mesh(courtyardPavGeo, pavingMat)
  courtyardFloor.rotation.x = -Math.PI / 2
  courtyardFloor.position.set(0, 0.015, 0)
  courtyardFloor.receiveShadow = true
  group.add(courtyardFloor)

  // Pelouses
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x33522d,
    roughness: 0.9,
  })
  const lawnGeo1 = new THREE.PlaneGeometry(2.4, doubleWingTotalLen - 4.5)
  const lawn1 = new THREE.Mesh(lawnGeo1, lawnMat)
  lawn1.rotation.x = -Math.PI / 2
  lawn1.position.set(2.2, 0.02, 0)
  group.add(lawn1)

  const lawnGeo2 = new THREE.PlaneGeometry(2.4, doubleWingTotalLen - 4.5)
  const lawn2 = new THREE.Mesh(lawnGeo2, lawnMat)
  lawn2.rotation.x = -Math.PI / 2
  lawn2.position.set(-2.2, 0.02, 0)
  group.add(lawn2)

  // Arbres d'ombrage dans la cour
  const treePositions = [
    { x: -1.8, z: -5.0, scale: 1.2 },
    { x: -1.8, z: 5.0, scale: 1.2 },
    { x: 2.0, z: -4.0, scale: 1.3 },
    { x: 2.0, z: 4.0, scale: 1.3 },
  ]

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2c1d12, roughness: 0.9 })
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x22361e,
    roughness: 0.7,
  })

  treePositions.forEach((tp) => {
    const trunkGeo = new THREE.CylinderGeometry(0.12 * tp.scale, 0.18 * tp.scale, 1.8 * tp.scale, 8)
    const trunk = new THREE.Mesh(trunkGeo, trunkMat)
    trunk.position.set(tp.x, (1.8 * tp.scale) / 2, tp.z)
    trunk.castShadow = true
    group.add(trunk)

    const folGeo1 = new THREE.DodecahedronGeometry(0.9 * tp.scale, 1)
    const fol1 = new THREE.Mesh(folGeo1, foliageMat)
    fol1.position.set(tp.x, 1.8 * tp.scale, tp.z)
    fol1.castShadow = true
    group.add(fol1)

    const folGeo2 = new THREE.DodecahedronGeometry(0.65 * tp.scale, 1)
    const fol2 = new THREE.Mesh(folGeo2, foliageMat)
    fol2.position.set(tp.x, 2.5 * tp.scale, tp.z)
    fol2.castShadow = true
    group.add(fol2)
  })

  return { group, colliders, materials }
}
