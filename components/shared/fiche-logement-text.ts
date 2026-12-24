import { engagements } from "@/lib/types"

const clauses: Readonly<Record<string, string>> = {
  "à libérer obligatoirement ma chambre au plus tard le 31 juillet de l'année académique en cours ;": "vacate my room no later than 31 July of the current academic year;",
  "à ne pas changer délibérément de chambre ;": "not change rooms on my own initiative;",
  "à ne pas céder ma chambre à une autre personne ;": "not transfer my room to anyone else;",
  "à n'héberger personne dans ma chambre ;": "not let anyone stay in my room;",
  "à ne pas déplacer le matériel d'une chambre à une autre (lit, matelas, table, chaise, banc, miroir, etc.) sans autorisation préalable de la Division des Logements ;": "not move equipment between rooms (bed, mattress, table, chair, bench, mirror, etc.) without prior permission from the Housing Division;",
  "à conserver ma chambre en bon état en évitant de planter les clous ou crochets aux murs et d'y coller des affiches ;": "keep my room in good condition and not put nails, hooks or posters on its walls;",
  "à réparer à mes frais toutes les dégradations dues à ma négligence ;": "pay for repairs to any damage caused by my negligence;",
  "à assurer la propreté des lieux communs (couloirs, WC, escaliers, cours, etc.) suivant un planning établi ;": "keep common areas (corridors, toilets, stairs, courtyards, etc.) clean according to the schedule;",
  "à ne pas jeter les ordures par la fenêtre, mais les déposer dans les poubelles affectées à cet effet ;": "put rubbish in the designated bins and not throw it out of the window;",
  "à prendre part aux travaux d'investissement humain dans le cadre de la campagne « CAMPUS PROPRE » ;": "take part in community work for the “CLEAN CAMPUS” campaign;",
  "à ne pas être responsable des visites intempestives, des bruits, des agressions et du vol à la Cité ;": "not cause disruptive visits, noise, assaults or theft at the residence;",
  "à ne mettre aucune affiche à la Cité Universitaire sans une autorisation préalable du Directeur du Centre des Œuvres Universitaires ;": "not put up posters at the residence without prior permission from the Director of University Student Services;",
  "à ne tenir aucune réunion politique ou religieuse dans ma chambre ;": "not hold political or religious meetings in my room;",
  "à ne pas planter les clous sur les murs de la chambre ;": "not put nails in the room walls;",
  "à ne pas refaire la peinture de la chambre ;": "not repaint the room;",
}

export function engagementsLogement(t: (fr: string, en: string) => string) {
  return engagements.map((clause) => ({ key: clause, label: t(clause, Object.hasOwn(clauses, clause) ? clauses[clause] : clause) }))
}
