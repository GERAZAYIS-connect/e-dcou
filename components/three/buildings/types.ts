import * as THREE from "three"

export interface BuildingData {
  code: string
  name: string
  cite: string
  type: "Commune" | "Individuelle"
  occupancy: number
  totalBeds: number
  occupiedBeds: number
  levels: number
  concierge: string
}

export interface Building3DResult {
  group: THREE.Group
  colliders: THREE.Mesh[]
  materials: THREE.MeshStandardMaterial[]
}
