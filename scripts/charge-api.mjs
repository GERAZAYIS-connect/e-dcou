// Test de charge simple : N travailleurs appellent l'API authentifiée pendant une durée donnée.
// Usage : BASE=http://localhost:3000 CONCURRENCE=10 DUREE=10000 node scripts/charge-api.mjs
const BASE = process.env.BASE ?? "http://localhost:3000"
const CONCURRENCE = Number(process.env.CONCURRENCE ?? 10)
const DUREE = Number(process.env.DUREE ?? 10_000)
const IDENTIFIANT = process.env.DCOU_ADMIN_EMAIL ?? "d.abena@dcou.uy1.cm"
const MOT_DE_PASSE = process.env.DCOU_ADMIN_PASSWORD ?? process.env.DCOU_DEMO_PASSWORD ?? "dcou2025"

const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ identifiant: IDENTIFIANT, motDePasse: MOT_DE_PASSE }),
})
if (!login.ok) throw new Error(`Connexion impossible (${login.status}) : ${await login.text()}`)
const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0]

const latences = []
let erreurs = 0
const fin = Date.now() + DUREE

async function travailleur() {
  while (Date.now() < fin) {
    const debut = performance.now()
    try {
      const r = await fetch(`${BASE}/api/dashboard`, { headers: { cookie }, signal: AbortSignal.timeout(10_000) })
      await r.arrayBuffer()
      if (!r.ok) erreurs++
    } catch {
      erreurs++
    }
    latences.push(performance.now() - debut)
  }
}

const t0 = performance.now()
await Promise.all(Array.from({ length: CONCURRENCE }, travailleur))
const duree = (performance.now() - t0) / 1000
latences.sort((a, b) => a - b)
const centile = (p) => latences[Math.min(latences.length - 1, Math.floor((latences.length - 1) * p))] ?? 0

console.log(JSON.stringify({
  base: BASE,
  concurrence: CONCURRENCE,
  duree_s: Number(duree.toFixed(2)),
  requetes: latences.length,
  requetes_par_seconde: Number((latences.length / duree).toFixed(1)),
  erreurs,
  latence_ms: {
    moyenne: Number((latences.reduce((s, x) => s + x, 0) / Math.max(1, latences.length)).toFixed(1)),
    p50: Number(centile(0.5).toFixed(1)),
    p95: Number(centile(0.95).toFixed(1)),
    p99: Number(centile(0.99).toFixed(1)),
    max: Number((latences.at(-1) ?? 0).toFixed(1)),
  },
}, null, 2))
if (erreurs > 0) process.exitCode = 1
