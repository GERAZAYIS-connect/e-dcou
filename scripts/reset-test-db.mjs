// Remise à zéro explicite des bases SQLite de test persistantes.
// Les tests gardent leurs fichiers entre les exécutions ; ce script les supprime.
import fs from "node:fs"

for (const dossier of [".tmp-playwright", ".tmp-e2e"]) {
  fs.rmSync(dossier, { recursive: true, force: true })
  console.log(`supprimé : ${dossier}`)
}
