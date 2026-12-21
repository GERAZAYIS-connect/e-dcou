// Journal structuré (JSON par ligne) lisible dans la console, y compris dans les
// logs Vercel. Ne jamais y placer de mot de passe, de cookie ou de corps de requête.

type Niveau = "info" | "warn" | "error"

export function log(niveau: Niveau, evenement: string, champs: Record<string, unknown> = {}) {
  const ligne = JSON.stringify({ ts: new Date().toISOString(), niveau, evenement, ...champs })
  if (niveau === "error") console.error(ligne)
  else if (niveau === "warn") console.warn(ligne)
  else console.log(ligne)
}
