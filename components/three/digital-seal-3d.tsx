"use client"

import { useEffect, useRef } from "react"
import * as THREE from "three"
import { useI18n } from "@/lib/i18n/client"

interface DigitalSeal3DProps {
  size?: number
  className?: string
}

export function DigitalSeal3D({ size = 110, className = "" }: DigitalSeal3DProps) {
  const { t } = useI18n()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50)
    camera.position.set(0, 0, 4.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(size, size)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.appendChild(renderer.domElement)

    // Outer Ring Particles
    const particleCount = 72
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(particleCount * 3)
    const radius = 1.4

    for (let i = 0; i < particleCount; i++) {
      const theta = (i / particleCount) * Math.PI * 2
      positions[i * 3] = Math.cos(theta) * radius
      positions[i * 3 + 1] = Math.sin(theta) * radius
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.1
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    const particleMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.055,
      transparent: true,
      opacity: 0.85,
    })
    const outerRing = new THREE.Points(geometry, particleMat)
    scene.add(outerRing)

    // Inner Geometric Ring
    const innerRingGeo = new THREE.RingGeometry(0.9, 0.95, 32)
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x888899,
      wireframe: true,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    })
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat)
    scene.add(innerRing)

    // Center Octagon Emblem
    const emblemGeo = new THREE.CircleGeometry(0.55, 8)
    const emblemMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.75,
    })
    const emblem = new THREE.Mesh(emblemGeo, emblemMat)
    scene.add(emblem)

    // Central Core
    const coreGeo = new THREE.IcosahedronGeometry(0.25, 0)
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
    })
    const core = new THREE.Mesh(coreGeo, coreMat)
    scene.add(core)

    // Mouse tilt effect
    let mouseX = 0
    let mouseY = 0
    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      mouseX = (e.clientX - (rect.left + rect.width / 2)) * 0.005
      mouseY = (e.clientY - (rect.top + rect.height / 2)) * 0.005
    }

    window.addEventListener("mousemove", onMouseMove)

    // Animation loop
    let frameId: number
    const animate = () => {
      frameId = requestAnimationFrame(animate)

      outerRing.rotation.z += 0.008
      innerRing.rotation.z -= 0.012
      emblem.rotation.z += 0.005
      core.rotation.x += 0.015
      core.rotation.y += 0.02

      scene.rotation.y += (mouseX - scene.rotation.y) * 0.1
      scene.rotation.x += (mouseY - scene.rotation.x) * 0.1

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener("mousemove", onMouseMove)
      geometry.dispose()
      particleMat.dispose()
      innerRingGeo.dispose()
      innerRingMat.dispose()
      emblemGeo.dispose()
      emblemMat.dispose()
      coreGeo.dispose()
      coreMat.dispose()
      renderer.dispose()
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [size])

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center ${className}`}
      title={t("Sceau d'authenticité numérique DCOU", "DCOU digital authenticity seal")}
    />
  )
}
