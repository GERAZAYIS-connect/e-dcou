import type { MediaAccueil } from "../medias-accueil"
import type { Db } from "./db"

export function listerMediasAccueil(d: Db) {
  return d.all<MediaAccueil>("SELECT id, cite, largeur, hauteur FROM medias_accueil ORDER BY cite")
}
