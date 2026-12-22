"use client"

import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import type { CampusCanvas3DProps } from "./campus-canvas"

// three.js et la scène ne sont chargés qu'à l'approche du viewport, pendant un
// temps mort : le premier écran mobile reste léger.
const CampusCanvas3D = dynamic(
  () => import("./campus-canvas").then((m) => m.CampusCanvas3D),
  { ssr: false, loading: () => <Squelette /> },
)

function Squelette() {
  return <div className="my-2 h-72 w-full animate-pulse rounded-2xl border border-border/40 bg-secondary sm:h-84" />
}

export function CampusCanvas3DLazy(props: CampusCanvas3DProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [monte, setMonte] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!("IntersectionObserver" in window)) {
      setMonte(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entree]) => {
        if (!entree.isIntersecting) return
        observer.disconnect()
        const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback
        if (idle) idle(() => setMonte(true), { timeout: 1200 })
        else setMonte(true)
      },
      { rootMargin: "350px" },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return <div ref={ref}>{monte ? <CampusCanvas3D {...props} /> : <Squelette />}</div>
}
