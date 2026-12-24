// Parcours de bout en bout contre l'API : dépôt → examen → votes → attribution → paiement → reçu.
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import sharp from "sharp"

const BASE = process.env.BASE ?? "http://localhost:3111"
const MOT_DE_PASSE = process.env.DCOU_DEMO_PASSWORD ?? "dcou2025"
const DATA_DIR = process.env.DCOU_DATA_DIR ?? path.join(process.cwd(), "data")
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET ?? ""
let ok = 0
let ko = 0

function client() {
  let cookie = ""
  return async (method, path, body, isForm) => {
    const res = await fetch(BASE + "/api" + path, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...(body && !isForm ? { "content-type": "application/json" } : {}), origin: BASE },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    })
    const set = res.headers.get("set-cookie")
    if (set) cookie = set.split(";")[0]
    const ct = res.headers.get("content-type") ?? ""
    return { status: res.status, data: ct.includes("json") ? await res.json() : await res.arrayBuffer() }
  }
}

function check(label, cond, extra = "") {
  if (cond) ok++
  else ko++
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${cond ? "" : "  → " + JSON.stringify(extra).slice(0, 300)}`)
}

const pdf = () => new File([Buffer.from("%PDF-1.4\n%test\n")], "piece.pdf", { type: "application/pdf" })
async function upload(api, file = pdf(), usage) {
  const fd = new FormData()
  fd.append("file", file)
  if (usage) fd.append("usage", usage)
  return api("POST", "/files", fd, true)
}

/** Lit la référence fournisseur enregistrée en base (le webhook ne la renvoie pas dans la réponse API). */
function providerRef(ref) {
  const db = new DatabaseSync(path.join(DATA_DIR, "dcou.db"), { readOnly: true })
  const row = db.prepare("SELECT provider_ref FROM paiements WHERE ref = ?").get(ref)
  db.close()
  return row?.provider_ref
}

/** Envoie un webhook correctement signé, comme le ferait l'opérateur de paiement. */
async function webhook(providerRefValue, status = "SUCCESSFUL", secret = WEBHOOK_SECRET) {
  const body = JSON.stringify({ providerRef: providerRefValue, status })
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")
  const res = await fetch(BASE + "/api/paiements/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-timestamp": timestamp, "x-signature": signature },
    body,
  })
  return { status: res.status, data: await res.json() }
}

const anon = client()
const admin = client()
const gest = client()
const compta = client()
const comm = client()
const commNkolo = client()
const commAbega = client()
const commOwona = client()
const commAbsent = client()
const etu = client()
const aline = client()
const concA = client()
const concB = client()

// ── Accès ──
let r = await anon("GET", "/dossiers")
check("anonyme : /dossiers refusé (401)", r.status === 401, r)
r = await anon("POST", "/auth/login", { identifiant: "d.abena@dcou.uy1.cm", motDePasse: "mauvais" })
check("mauvais mot de passe refusé (401)", r.status === 401, r)
r = await fetch(BASE + "/dcou", { redirect: "manual" })
check("proxy : /dcou sans session → redirection /connexion", r.status === 307 && r.headers.get("location")?.includes("/connexion"), r.status)

for (const [api, id] of [
  [admin, "d.abena@dcou.uy1.cm"], [gest, "p.nkolo@dcou.uy1.cm"], [compta, "h.tchami@dcou.uy1.cm"],
  [comm, "j.essama@dcou.uy1.cm"], [commNkolo, "m.nkolo@dcou.uy1.cm"], [commAbega, "c.abega@dcou.uy1.cm"],
  [commOwona, "b.owona@dcou.uy1.cm"], [commAbsent, "r.tchouamou@dcou.uy1.cm"],
  [aline, "21A0457UY1"], [concA, "concierge.a@dcou.uy1.cm"], [concB, "concierge.b@dcou.uy1.cm"],
]) {
  r = await api("POST", "/auth/login", { identifiant: id, motDePasse: MOT_DE_PASSE })
  check(`connexion ${id}`, r.status === 200 && r.data.user, r)
}

// ── Inscription d'un nouvel étudiant ──
const mat = `26A${String(Math.floor(1000 + Math.random() * 8999))}UY1`
r = await etu("POST", "/auth/register", { nom: "Test", prenom: "Élise", matricule: mat, email: `${mat.toLowerCase()}@etu.uy1.cm`, telephone: "677123456", dateNaissance: "2006-01-15", motDePasse: "motdepasse1" })
check("inscription étudiant", r.status === 200 && r.data.user.role === "ETUDIANT", r)
r = await etu("POST", "/auth/register", { nom: "Test", prenom: "Élise", matricule: mat, email: "x@y.cm", telephone: "677123456", dateNaissance: "2006-01-15", motDePasse: "motdepasse1" })
check("matricule en double refusé (409)", r.status === 409, r)
r = await anon("POST", "/auth/register", { nom: "Hors", prenom: "Age", matricule: `26Z${Date.now()}`, email: `horsage${Date.now()}@etu.uy1.cm`, telephone: "677123456", dateNaissance: "1980-01-01", motDePasse: "motdepasse1" })
check("inscription hors limite d'âge refusée", r.status === 400, r)
r = await anon("GET", "/acces-cite")
check("limites d'âge publiques", r.status === 200 && r.data.ageMin >= 10 && r.data.ageMax >= r.data.ageMin, r)

// ── Cloisonnement ──
r = await etu("GET", "/dossiers")
check("nouvel étudiant : aucun dossier visible", r.status === 200 && r.data.length === 0, r)
r = await aline("GET", "/dossiers")
check("Aline : ne voit que son dossier", r.data.length === 1 && r.data[0].matricule === "21A0457UY1", r.data?.length)
const numAline = r.data[0].numero
r = await etu("GET", `/dossiers/${numAline}`)
check("étudiant : dossier d'autrui invisible (404)", r.status === 404, r)
r = await etu("GET", "/chambres")
check("étudiant : registre des chambres interdit (403)", r.status === 403, r)
r = await etu("PATCH", `/dossiers/${numAline}`, { statut: "Retenu" })
check("étudiant : ne peut pas changer un statut (403)", r.status === 403, r)

// ── Fichiers ──
r = await upload(etu, new File([Buffer.from("MZ fake exe")], "virus.pdf"))
check("fichier dont le contenu ne correspond pas à l'extension refusé", r.status === 400, r)
r = await upload(etu, new File([Buffer.from("x")], "script.exe"))
check("extension non autorisée refusée", r.status === 400, r)
const pieces = []
const imagePortrait = await sharp({ create: { width: 500, height: 500, channels: 3, background: "#f4f4f4" } }).png().toBuffer()
const photo = new File([imagePortrait], "portrait-test.png", { type: "image/png" })
for (const nom of ["Fiche d'information en ligne signée", "Carte Nationale d'Identité", "Acte de naissance", "Reçu de préinscription (nouveaux)", "02 photos 4×4"]) {
  r = nom === "02 photos 4×4" ? await upload(etu, photo, "photo-identite") : await upload(etu)
  pieces.push({ nom, fichier: r.data.nom, fileId: r.data.id })
}
check("5 pièces téléversées", pieces.every((p) => p.fileId), pieces)
const dbFichiers = new DatabaseSync(path.join(DATA_DIR, "dcou.db"), { readOnly: true })
const cheminStocke = dbFichiers.prepare("SELECT chemin FROM files WHERE id = ?").get(pieces[0].fileId).chemin
dbFichiers.close()
const octetsDisque = fs.readFileSync(path.join(DATA_DIR, "uploads", cheminStocke))
check("fichier chiffré au repos (en-tête DCOUENC1)", octetsDisque.subarray(0, 8).toString() === "DCOUENC1", octetsDisque.subarray(0, 8).toString())
r = await etu("GET", `/files/${pieces[0].fileId}`)
check("fichier déchiffré à la lecture", Buffer.from(r.data).subarray(0, 5).toString() === "%PDF-", r.status)
r = await aline("GET", `/files/${pieces[0].fileId}`)
check("fichier d'un autre étudiant inaccessible (404)", r.status === 404, r.status)
r = await gest("GET", `/files/${pieces[0].fileId}`)
check("fichier non rattaché à un dossier : invisible même pour le personnel (404)", r.status === 404, r.status)
r = await etu("POST", "/ocr", { fileId: pieces[0].fileId })
check("OCR désactivé : pas de lecture automatique", r.status === 409, r)
const cfgOcr = (await admin("GET", "/parametres")).data
await admin("PUT", "/parametres", { ...cfgOcr, options: { ...cfgOcr.options, validationOcr: true } })
const scan = new FormData()
const imageScan = await sharp(Buffer.from(`<svg width="1000" height="360" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><g font-family="Arial,sans-serif" font-size="54"><text x="50" y="130">Nom : TEST</text><text x="50" y="250">Date de naissance : 15/01/2006</text></g></svg>`)).png().toBuffer()
scan.append("file", new File([imageScan], "fiche-test.png", { type: "image/png" }))
r = await etu("POST", "/ocr", scan, true)
check("OCR local : lecture d’une image synthétique", r.status === 200 && r.data.nom === "TEST" && r.data.dateNaissance === "2006-01-15", r)
await admin("PUT", "/parametres", cfgOcr)

// ── Dépôt ──
const demande = { nom: "Test", prenom: "Élise", cite: "Ancienne Cité Universitaire", typeChambre: "Commune", faculte: "Faculté des Sciences", niveau: "Licence 1", telephone: "677123456", dateNaissance: "15/01/2006", lieuNaissance: "Garoua", adresseFamille: "Garoua", boursier: true, typeEtudiant: "nouveau", pieces: pieces.slice(1), handicap: false,
  fiche: { sexe: "FÉMININ", residenceActuelle: "Ngoa-Ekellé", nationalite: "Cameroun", regionOrigine: "Nord", departementOrigine: "Bénoué", filiere: "Biochimie", classeReprise: "", dejaHabite: false, nomPere: "Test Paul", professionPere: "Enseignant", nomMere: "Test Marie", professionMere: "Commerçante", correspondant: "Test Jean", telephoneCorrespondant: "699000000", villeCorrespondant: "Yaoundé", sport: true, art: false, declaration: true, engagement: true } }
r = await etu("POST", "/dossiers", { ...demande, pieces: pieces.slice(0, 2) })
check("dépôt incomplet refusé (400)", r.status === 400, r)
r = await etu("POST", "/dossiers", { ...demande, pieces: [...demande.pieces, demande.pieces[0]] })
check("pièce fournie en double refusée (400)", r.status === 400, r)
r = await etu("POST", "/dossiers", { ...demande, fiche: { ...demande.fiche, engagement: false } })
check("dépôt sans engagement approuvé refusé (400)", r.status === 400, r)
r = await etu("POST", "/dossiers", { ...demande, fiche: { ...demande.fiche, correspondant: "" } })
check("fiche sans correspondant à Yaoundé refusée (400)", r.status === 400, r)
r = await etu("POST", "/dossiers", { ...demande, fiche: { ...demande.fiche, departementOrigine: "Wouri" } })
check("département hors de la région d'origine refusé (400)", r.status === 400, r)
r = await etu("POST", "/dossiers", demande)
check("dépôt du dossier", r.status === 200 && r.data.statut === "Soumis" && r.data.matricule === mat, r)
check("la photo 4 × 4 vérifiée est liée au dossier", r.data.photoId === pieces.at(-1).fileId, r.data?.photoId)
check("fiche de logement enregistrée, avec numéro d'ordre et date d'engagement", r.data.fiche?.filiere === "Biochimie" && r.data.fiche.engagementLe && r.data.ordre > 0, r.data?.fiche)
const num = r.data.numero
check("score calculé (boursier, Garoua, L1) élevé", r.data.score >= 85, r.data.score)
r = await etu("POST", "/dossiers", demande)
check("second dossier actif refusé (409)", r.status === 409, r)
r = await gest("GET", `/files/${pieces[1].fileId}`)
check("gestionnaire : accès à la pièce d'un dossier déposé", r.status === 200, r.status)
r = await compta("GET", `/files/${pieces[1].fileId}`)
check("comptable : pièce de dossier inaccessible (404)", r.status === 404, r.status)
r = await comm("GET", `/dossiers/${num}`)
check("commission : dossier non encore transmis invisible (404)", r.status === 404, r.status)
r = await comm("GET", `/files/${pieces[1].fileId}`)
check("commission : pièce d'un dossier non transmis inaccessible (404)", r.status === 404, r.status)

// ── Instruction ──
r = await gest("POST", `/dossiers/${num}/attribuer`, { chambre: "B-105" })
check("attribution impossible avant décision (409)", r.status === 409, r)
r = await comm("PATCH", `/dossiers/${num}`, { statut: "En examen" })
check("membre de commission : ne peut pas instruire (403)", r.status === 403, r)
r = await gest("PATCH", `/dossiers/${num}`, { statut: "Retenu" })
check("Soumis → Retenu direct refusé (409)", r.status === 409, r)
r = await gest("PATCH", `/dossiers/${num}/pieces`, { nom: pieces[1].nom, statut: "Validé" })
check("validation d'une pièce", r.status === 200 && r.data.pieces[0].statut === "Validé", r)
r = await gest("PATCH", `/dossiers/${num}`, { statut: "En examen" })
check("transmission en examen", r.status === 200 && r.data.statut === "En examen", r)
r = await comm("GET", `/files/${pieces[1].fileId}`)
check("commission : pièce d'un dossier transmis accessible", r.status === 200, r.status)

// ── Commission ──
r = await comm("GET", "/commission")
const sessionCommission = r.data.activeSessionId
const membres = r.data.membres
check("commission : dossier à examiner présent", r.data.dossiers.some((d) => d.numero === num && d.statut === "À examiner"), r.data.dossiers?.length)
const presents = membres.filter((m) => m.presence === "Présent")
const absent = membres.find((m) => m.presence === "Absent")
check("commission : un compte nominatif par membre présent", presents.length === 4 && presents.filter((m) => m.estMoi).length === 1, membres)
r = await comm("POST", "/commission/votes", { dossier: num, membreNom: absent.nom, decision: "Retenu", note: 5 })
check("usurpation d'un autre membre refusée (403)", r.status === 403, r)
r = await commAbsent("POST", "/commission/votes", { dossier: num, decision: "Retenu", note: 5 })
check("vote d'un membre absent refusé (409)", r.status === 409, r)
r = await gest("POST", "/commission/votes", { dossier: num, decision: "Retenu", note: 5 })
check("gestionnaire : ne peut pas voter (403)", r.status === 403, r)
r = await comm("POST", "/commission/votes", { dossier: num, decision: "Retenu", note: 5 })
check("1er vote → en délibération", r.status === 200 && r.data.dossiers.find((d) => d.numero === num).statut === "En délibération", r)
r = await comm("POST", "/commission/votes", { dossier: num, decision: "Retenu", note: 4 })
check("revote du même membre : remplace, ne s'ajoute pas", r.data.dossiers.find((d) => d.numero === num).votes.length === 1, r)
r = await commNkolo("POST", "/commission/votes", { dossier: num, decision: "Refusé", note: 2 })
r = await commAbega("POST", "/commission/votes", { dossier: num, decision: "Retenu", note: 4 })
check("2 pour / 1 contre sur 4 présents : pas encore de majorité", r.data.dossiers.find((d) => d.numero === num).statut === "En délibération", r.data.dossiers?.find((d) => d.numero === num))
r = await commOwona("POST", "/commission/votes", { dossier: num, decision: "Retenu", note: 5 })
check("3 voix pour → dossier retenu par la commission", r.status === 200 && r.data.dossiers.find((d) => d.numero === num).statut === "Retenu", r)
r = await etu("GET", "/dossiers")
check("dossier retenu → chambre attribuée automatiquement, dans la cité et le type demandés", r.data[0].statut === "Attribué" && r.data[0].chambre?.cite === "Ancienne Cité Universitaire" && r.data[0].typeChambre === "Commune", r.data[0]?.chambre)
const auto = r.data[0].chambre.numero
r = await gest("GET", "/chambres")
const autoRoom = r.data.chambres.find((c) => c.numero === auto)
const sexes = []
for (const occupant of autoRoom.occupants) {
  const dossier = await gest("GET", `/dossiers/${occupant.dossier}`)
  sexes.push(dossier.data.fiche?.sexe)
}
check("chambre collective : capacité respectée et occupants du même sexe", autoRoom.occupee >= 1 && autoRoom.occupee <= autoRoom.capacite && sexes.every((s) => s === sexes[0]), { autoRoom, sexes })
r = await gest("POST", "/dossiers/attribution-auto")
check("attribution automatique de la liste d'attente (dossiers retenus sans chambre)", r.status === 200 && r.data.attribues >= 6 && r.data.enAttente === 0, r.data)
r = await comm("POST", "/dossiers/attribution-auto")
check("commission : ne lance pas l'attribution (403)", r.status === 403, r)

// ── Attribution ──
r = await gest("GET", "/chambres")
const libre = r.data.chambres.find((c) => c.batiment === "B" && c.occupee === 0 && c.statut === "Disponible")
const pleine = r.data.chambres.find((c) => c.statut === "Complète")
const maint = r.data.chambres.find((c) => c.statut === "Maintenance")
r = await gest("POST", `/dossiers/${num}/attribuer`, { chambre: pleine.numero })
check("chambre complète refusée (409)", r.status === 409, r)
r = await gest("POST", `/dossiers/${num}/attribuer`, { chambre: maint.numero })
check("chambre en maintenance refusée (409)", r.status === 409, r)
r = await gest("POST", `/dossiers/${num}/attribuer`, { chambre: "Z-999" })
check("chambre inexistante refusée (404)", r.status === 404, r)
r = await gest("POST", `/dossiers/${num}/attribuer`, { chambre: libre.numero })
check("attribution de chambre", r.status === 200 && r.data.statut === "Attribué" && r.data.chambre.numero === libre.numero, r)
r = await gest("GET", "/chambres")
check("le registre reflète l'attribution", r.data.chambres.find((c) => c.numero === libre.numero).occupee === 1, r.data.chambres?.find((c) => c.numero === libre.numero))
r = await etu("POST", `/dossiers/${num}/pieces`, { nom: "Pièce complémentaire" })
check("étudiant : ajout de pièce après attribution refusé (409)", r.status === 409, r)
r = await gest("PATCH", `/chambres/${libre.numero}`, { maintenance: true })
check("mise en maintenance d'une chambre occupée refusée (409)", r.status === 409, r)
r = await gest("DELETE", `/chambres/${libre.numero}`)
check("suppression d'une chambre occupée refusée (409)", r.status === 409, r)

// ── Paiement ──
r = await etu("GET", "/paiements")
check("profil de paiement : 50 000 FCFA dus", r.data.studentProfile.soldeRestant === 50000, r.data.studentProfile)
r = await etu("POST", "/paiements", { moyenId: "mtn", telephone: "699123456", montant: 20000 })
check("numéro Orange sur MTN refusé (400)", r.status === 400, r)
r = await etu("POST", "/paiements", { moyenId: "mtn", telephone: "677123456", montant: 60000 })
check("montant supérieur au solde refusé (409)", r.status === 409, r)
r = await etu("POST", "/paiements", { moyenId: "mtn", telephone: "677120000", montant: 20000 })
check("refus de l'opérateur remonté (402)", r.status === 402, r)
r = await etu("POST", "/paiements", { moyenId: "mtn", telephone: "677123456", montant: 20000 })
check("paiement MTN confirmé", r.status === 200 && r.data.statut === "Confirmé", r)
const recu = r.data
r = await etu("POST", "/paiements", { moyenId: "mtn", telephone: "677123456", montant: 20000 })
check("paiement identique immédiat refusé (anti double-clic)", r.status === 409, r)
r = await etu("GET", "/dossiers")
check("solde du dossier : seul le paiement confirmé compte (20 000)", r.data[0].paiement.paye === 20000, r.data[0].paiement)
r = await etu("POST", "/paiements", { moyenId: "banque", montant: 10000 })
check("versement guichet : en attente, sans téléphone", r.status === 200 && r.data.statut === "En cours" && !r.data.telephone, r)
const webhookRef = providerRef(r.data.ref)
check("référence fournisseur du versement enregistrée", !!webhookRef, webhookRef)
r = await webhook(webhookRef, "SUCCESSFUL", "mauvais-secret")
check("webhook : signature invalide refusée (401)", r.status === 401, r)
r = await webhook(webhookRef, "SUCCESSFUL")
check("webhook signé : versement confirmé", r.status === 200 && r.data.ok === true, r)
r = await webhook(webhookRef, "SUCCESSFUL")
check("webhook rejoué : idempotent", r.status === 200 && r.data.ok === true, r)
r = await etu("GET", "/dossiers")
check("webhook : le versement confirmé compte (30 000)", r.data[0].paiement.paye === 30000, r.data[0].paiement)
r = await etu("POST", "/paiements", { moyenId: "banque", montant: 20000 })
check("second versement guichet : en attente de validation", r.status === 200 && r.data.statut === "En cours", r)
const guichet = r.data.ref
r = await etu("PATCH", `/paiements/${guichet}`, { statut: "Confirmé" })
check("étudiant : ne peut pas valider son propre versement (403)", r.status === 403, r)
r = await compta("PATCH", `/paiements/${guichet}`, { statut: "Confirmé" })
check("comptable : validation du versement", r.status === 200 && r.data.statut === "Confirmé", r)
r = await etu("GET", "/paiements")
check("loyer soldé (3 paiements confirmés, dont le webhook)", r.data.studentProfile.soldeRestant === 0 && r.data.transactions.filter((t) => t.statut === "Confirmé").length === 3, r.data)

// ── Vérification publique du reçu, webhook ──
r = await anon("GET", `/verification/${recu.codeValidation.toLowerCase()}`)
check("vérification publique du reçu sans identité ni chambre", r.data.valide === true && r.data.montant === 20000 && r.data.type === "RECU" && !("nom" in r.data) && !("matricule" in r.data) && !("chambre" in r.data), r)
r = await anon("GET", "/verification/REC-0000-000000")
check("reçu inconnu : invalide", r.data.valide === false, r)
r = await anon("POST", "/paiements/webhook", { providerRef: "x", status: "SUCCESSFUL" })
check("webhook sans signature refusé (401)", r.status === 401, r)
r = await webhook("SIM-inconnu")
check("webhook signé sur transaction inconnue (404)", r.status === 404, r)

// ── Notifications reçues par l'étudiant ──
r = await etu("GET", "/inbox")
check("boîte de l'étudiant : statut, attribution, paiements", r.data.length >= 5, r.data?.map((n) => n.titre))

// ── Renouvellement ──
r = await etu("GET", "/renouvellements")
check("renouvellement ouvert pour le nouveau résident", r.data.mien?.statut === "Non répondu" && !r.data.mien.detteLoyer, r.data.mien)
r = await etu("POST", "/renouvellements", { reinscrit: true, chambreInchangee: true })
check("renouvellement validé automatiquement (à jour, même chambre)", r.data.statut === "Validé", r)
r = await aline("POST", "/renouvellements", { reinscrit: true, chambreInchangee: true })
check("Aline (solde dû) : renouvellement en attente", r.data.statut === "En attente", r)
r = await gest("POST", "/renouvellements/relance")
check("relance des non-répondus", r.status === 200 && r.data.relances >= 1, r)

// ── Recours ──
const boris = client()
await boris("POST", "/auth/login", { identifiant: "23A0044UY1", motDePasse: MOT_DE_PASSE })
r = await boris("GET", "/dossiers")
const numBoris = r.data[0].numero
r = await boris("POST", `/dossiers/${numBoris}/recours`, { motif: "court" })
check("recours non motivé refusé (400)", r.status === 400, r)
r = await boris("POST", `/dossiers/${numBoris}/recours`, { motif: "Mon acte de naissance a été régularisé auprès du centre d'état civil, copie jointe." })
check("dépôt d'un recours", r.status === 200 && r.data.recours.statut === "Déposé", r)
r = await gest("PATCH", `/dossiers/${numBoris}/recours`, { statut: "Accepté", reponse: "Pièce régularisée, réexamen accordé." })
check("recours accepté mais pièce toujours refusée → renvoi bloqué (409)", r.status === 409, r)
const acteCorrige = (await upload(boris)).data.id
r = await boris("POST", `/dossiers/${numBoris}/pieces`, { nom: "Acte de naissance", fileId: acteCorrige })
check("l’étudiant remplace sa pièce refusée ; elle doit être revue", r.status === 200 && r.data.pieces.some((p) => p.fileId === acteCorrige && p.statut === "En attente"), r)
r = await gest("PATCH", `/dossiers/${numBoris}/pieces`, { nom: "Acte de naissance", statut: "Validé" })
r = await gest("PATCH", `/dossiers/${numBoris}/recours`, { statut: "Accepté", reponse: "Pièce régularisée, réexamen accordé." })
check("recours accepté → dossier renvoyé en examen", r.status === 200 && r.data.statut === "En examen" && r.data.recours.statut === "Accepté", r)

// ── Rubriques réservées aux résidents ──
r = await boris("GET", "/activites")
check("étudiant sans chambre : aucune activité visible", r.status === 200 && r.data.activites.length === 0 && r.data.associations.length === 0, r.data?.activites?.length)
r = await boris("POST", "/tickets", { titre: "Fuite", description: "Fuite d'eau dans le couloir du bâtiment." })
check("étudiant sans chambre : signalement refusé (409)", r.status === 409, r)
r = await boris("POST", "/activites/1/inscription")
check("étudiant sans chambre : inscription à une activité refusée (409)", r.status === 409, r)

// ── Activités ──
r = await etu("GET", "/activites")
const ouverte = r.data.activites.find((a) => a.statut === "Ouvert")
const complete = r.data.activites.find((a) => a.statut === "Complet")
r = await etu("POST", `/activites/${ouverte.id}/inscription`)
r = await etu("GET", "/activites")
check("inscription à une activité", r.data.activites.find((a) => a.id === ouverte.id).inscrit === true && r.data.activites.find((a) => a.id === ouverte.id).inscrits === ouverte.inscrits + 1, r)
if (complete) {
  r = await etu("POST", `/activites/${complete.id}/inscription`)
  check("activité complète refusée (409)", r.status === 409, r)
}
r = await etu("POST", "/activites", { titre: "x", categorie: "Sportif", cite: "x", date: "2030-01-01", heure: "10:00", capacite: 10 })
check("étudiant : ne peut pas publier d'activité (403)", r.status === 403, r)

// ── Tickets ──
r = await etu("POST", "/tickets", { titre: "Fuite d'eau", description: "Robinet du lavabo qui fuit en continu.", priorite: "Haute", cite: "Bâtiment Z" })
check("signalement de panne par l'étudiant", r.status === 200, r)
r = await etu("GET", "/tickets")
check("étudiant : ne voit que son ticket, localisé d'après sa chambre", r.data.tickets.length === 1 && r.data.tickets[0].cite === "Bâtiment B", r.data.tickets)
const tk = r.data.tickets[0].id
r = await gest("PATCH", `/tickets/${tk}`, { statut: "En cours" })
check("ticket « en cours » sans intervenant refusé (409)", r.status === 409, r)
r = await gest("PATCH", `/tickets/${tk}`, { assigneA: "M. Victor Onana" })
r = await gest("PATCH", `/tickets/${tk}`, { statut: "Résolu" })
r = await etu("GET", "/inbox")
check("étudiant notifié de la résolution", r.data.some((n) => n.titre === "Signalement résolu"), r.data?.map((n) => n.titre))

// ── Notifications de masse, archives, paramètres, équipe ──
r = await gest("POST", "/notifications", { destinataires: "Résidents — Bâtiment B", canal: "SMS", sujet: "Coupure d'eau", message: "Coupure demain de 8h à 12h." })
check("communication ciblée par bâtiment", r.status === 200 && r.data.envoyes >= 1, r)
let fd = new FormData()
fd.append("nom", "PV de test")
fd.append("categorie", "Procès-verbal")
fd.append("annee", "2026")
fd.append("file", pdf())
r = await gest("POST", "/archives", fd, true)
check("versement d'une archive", r.status === 200, r)
r = await gest("GET", "/archives")
const arc = r.data.find((a) => a.nom === "PV de test")
r = await gest("GET", `/files/${arc.fileId}?download=1`)
check("téléchargement de l'archive", r.status === 200 && Buffer.from(r.data).toString().startsWith("%PDF"), r.status)
r = await gest("PUT", "/parametres", {})
check("gestionnaire : ne peut pas modifier les paramètres (403)", r.status === 403, r)
r = await admin("GET", "/parametres")
const params = r.data
r = await admin("PUT", "/parametres", { ...params, campagne: { ...params.campagne, depotOuvert: false } })
check("admin : fermeture du dépôt", r.status === 200 && r.data.campagne.depotOuvert === false, r)
r = await boris("GET", "/campagne")
check("l'étudiant voit le dépôt fermé", r.data.depotOuvert === false, r)
await admin("PUT", "/parametres", params)
r = await admin("PUT", "/parametres", { ...params, campagne: { ...params.campagne, ageMin: 18, ageMax: 25 } })
check("admin : modification de la limite d'âge", r.status === 200 && r.data.campagne.ageMin === 18 && r.data.campagne.ageMax === 25, r)
r = await boris("GET", "/campagne")
check("l'étudiant voit la limite d'âge", r.data.ageMin === 18 && r.data.ageMax === 25, r)
await admin("PUT", "/parametres", params)
r = await admin("POST", "/equipe", { nom: "Nouveau", prenom: "Agent", email: `agent${Date.now()}@dcou.uy1.cm`, role: "GESTIONNAIRE" })
check("invitation d'un membre avec mot de passe provisoire", r.status === 200 && r.data.motDePasseProvisoire.length >= 10, r)
r = await admin("GET", "/dashboard")
check("tableau de bord", r.status === 200 && r.data.kpis.length === 4 && r.data.recents.items[0].id === num, r.data?.recents?.items?.[0])

// ── Chaque rôle ne voit que ce qui le concerne ──
const interdit = async (api, qui, chemins) => {
  for (const c of chemins) {
    r = await api("GET", c)
    check(`${qui} : ${c} interdit (403)`, r.status === 403, r.status)
  }
}
await interdit(compta, "comptable", ["/dossiers", "/chambres", "/commission", "/renouvellements", "/notifications", "/activites", "/equipe", "/audit", "/parametres"])
await interdit(comm, "commission", ["/chambres", "/paiements", "/renouvellements", "/notifications", "/equipe", "/audit", "/parametres"])
await interdit(gest, "gestionnaire", ["/commission", "/paiements", "/equipe", "/audit", "/parametres"])
await interdit(concA, "concierge", ["/dossiers", "/commission", "/paiements", "/renouvellements", "/archives", "/equipe", "/audit", "/parametres"])
r = await compta("GET", "/paiements")
check("comptable : journal des encaissements", r.status === 200 && r.data.transactions.length > 5, r.status)
r = await compta("GET", "/archives")
check("comptable : archives limitées à la catégorie Paiement", r.status === 200 && r.data.every((a) => a.categorie === "Paiement"), r.data?.map((a) => a.categorie))
r = await comm("GET", "/archives")
check("commission : ni l'archive RH ni le PV du gestionnaire hors périmètre", r.data.every((a) => ["Attribution", "Procès-verbal"].includes(a.categorie)) && r.data.some((a) => a.nom === "PV de test"), r.data?.length)
r = await compta("GET", `/files/${arc.fileId}`)
check("comptable : fichier d'un procès-verbal inaccessible (404)", r.status === 404, r.status)
r = await comm("GET", "/dossiers")
check("commission : uniquement les dossiers transmis", r.status === 200 && r.data.length > 0 && r.data.every((d) => d.statut !== "Soumis"), r.data?.length)
r = await compta("GET", "/dashboard")
check("comptable : tableau de bord financier", r.data.titre.includes("Recettes") && r.data.recents.items.every((i) => i.href === "/dcou/paiements"), r.data?.titre)
r = await gest("GET", "/dashboard")
check("gestionnaire : aucun chiffre de recette au tableau de bord", !JSON.stringify(r.data).includes("encaiss"), r.data?.kpis)

// ── Concierge : un bâtiment, et rien d'autre ──
r = await concA("GET", "/auth/me")
check("concierge A : rôle et bâtiment", r.data.user.role === "CONCIERGE" && r.data.user.batiment === "A", r.data)
r = await concA("GET", "/chambres")
check("concierge A : ne voit que le Bâtiment A", r.data.batiments.length === 1 && r.data.batiments[0].code === "A" && r.data.chambres.length > 0 && r.data.chambres.every((c) => c.batiment === "A"), r.data?.batiments)
check("concierge A : résidents avec matricule et état du loyer", r.data.chambres.some((c) => c.occupants.some((o) => o.matricule === "21A0457UY1" && o.aJour === false)), "")
r = await concA("PATCH", "/chambres/A-101", { maintenance: true })
check("concierge : ne modifie pas le registre (403)", r.status === 403, r)
r = await concA("POST", `/dossiers/${num}/liberer`)
check("concierge : ne libère pas une chambre (403)", r.status === 403, r)
r = await concB("GET", "/tickets")
check("concierge B : voit le ticket de son résident", r.data.tickets.some((t) => t.id === tk) && r.data.tickets.every((t) => t.cite === "Bâtiment B"), r.data?.tickets?.map((t) => t.cite))
r = await concA("GET", "/tickets")
check("concierge A : ne voit pas les tickets du Bâtiment B", !r.data.tickets.some((t) => t.id === tk) && r.data.tickets.every((t) => t.cite === "Bâtiment A"), r.data?.tickets?.map((t) => t.cite))
r = await concA("PATCH", `/tickets/${tk}`, { statut: "Fermé" })
check("concierge A : ticket d'un autre bâtiment intouchable (404)", r.status === 404, r)
r = await concB("PATCH", `/tickets/${tk}`, { statut: "Fermé" })
check("concierge B : clôt le ticket de son bâtiment", r.status === 200, r)
r = await concA("POST", "/tickets", { titre: "Ampoule du hall", description: "Ampoule grillée dans le hall d'entrée.", cite: "Bâtiment G" })
r = await concA("GET", "/tickets")
check("concierge A : son signalement est rattaché d'office au Bâtiment A", r.data.tickets[0].titre === "Ampoule du hall" && r.data.tickets[0].cite === "Bâtiment A", r.data?.tickets?.[0])
r = await concA("POST", "/notifications", { destinataires: "Tous les étudiants", canal: "SMS", sujet: "x", message: "x" })
check("concierge : pas de message à tous les étudiants (403)", r.status === 403, r)
r = await concA("POST", "/notifications", { destinataires: "Résidents — Bâtiment A", canal: "SMS", sujet: "Nettoyage du hall", message: "Samedi à 8h." })
check("concierge A : message aux résidents de son bâtiment", r.status === 200 && r.data.envoyes >= 1, r)
r = await aline("GET", "/inbox")
check("la résidente du Bâtiment A reçoit le message du concierge", r.data.some((n) => n.titre === "Nettoyage du hall"), r.data?.map((n) => n.titre))
r = await concA("GET", "/notifications")
check("concierge A : ne voit que ses communications, sans les déclencheurs", r.data.notifications.length === 1 && r.data.triggers.length === 0 && r.data.cibles.length === 1, r.data)
r = await concB("GET", "/notifications")
check("concierge B : voit la communication adressée à son bâtiment, pas celle du A", r.data.notifications.every((n) => n.destinataires.includes("Bâtiment B")), r.data?.notifications?.map((n) => n.destinataires))
r = await concA("POST", "/activites", { titre: "Réunion des résidents", categorie: "Associatif", cite: "Bâtiment G", date: "2031-01-10", heure: "18:00", capacite: 40 })
r = await concA("GET", "/activites")
check("concierge A : activité publiée pour son bâtiment, liste limitée", r.data.activites.some((a) => a.titre === "Réunion des résidents" && a.cite === "Bâtiment A") && r.data.activites.every((a) => ["Bâtiment A", "Tous bâtiments"].includes(a.cite)), r.data?.activites?.map((a) => a.cite))
r = await concA("GET", "/dashboard")
check("concierge A : tableau de bord de son bâtiment", r.data.titre.startsWith("Bâtiment A") && r.data.kpis.length === 4, r.data?.titre)
r = await concA("GET", `/files/${pieces[1].fileId}`)
check("concierge : pièces des dossiers inaccessibles (404)", r.status === 404, r.status)

// ── Affectation des concierges par l'administrateur ──
r = await admin("GET", "/equipe")
const equipe = r.data
check("équipe : un concierge par bâtiment", equipe.filter((m) => m.role === "CONCIERGE").length === 8 && new Set(equipe.filter((m) => m.role === "CONCIERGE").map((m) => m.batiment)).size === 8, equipe.length)
r = await admin("POST", "/equipe", { nom: "Second", prenom: "Concierge", email: `c${Date.now()}@dcou.uy1.cm`, role: "CONCIERGE" })
check("concierge sans bâtiment refusé (400)", r.status === 400, r)
r = await admin("POST", "/equipe", { nom: "Second", prenom: "Concierge", email: `c${Date.now()}@dcou.uy1.cm`, role: "CONCIERGE", batiment: "A" })
check("second concierge actif sur le même bâtiment refusé (409)", r.status === 409, r)
const cI = equipe.find((m) => m.batiment === "I")
r = await admin("PATCH", `/equipe/${cI.id}`, { actif: false })
r = await admin("POST", "/equipe", { nom: "Mbarga", prenom: "Luc", email: `luc${Date.now()}@dcou.uy1.cm`, role: "CONCIERGE", batiment: "I" })
check("remplacement du concierge d'un bâtiment", r.status === 200, r)

// ── Établissements, cités et bâtiments configurables ──
r = await boris("GET", "/campagne")
check("établissements proposés : ceux de Yaoundé I, sans la faculté de droit", r.data.etablissements.includes("Faculté des Sciences") && !r.data.etablissements.some((e) => /Droit|Juridique/.test(e)), r.data?.etablissements)
check("cités : Ancienne et Nouvelle Cité Universitaire", r.data.cites.map((c) => c.nom).sort().join("|") === "Ancienne Cité Universitaire|Nouvelle Cité Universitaire", r.data?.cites)
r = await admin("PUT", "/parametres", { ...params, etablissements: [...params.etablissements, "École de test"] })
check("admin : ajout d'un établissement", r.status === 200 && r.data.etablissements.includes("École de test"), r)
r = await gest("POST", "/batiments", { code: "F", cite: "Cité de test", type: "Individuelle", niveaux: 2, chambresParNiveau: 5 })
check("gestionnaire : ne crée pas de bâtiment (403)", r.status === 403, r)
r = await admin("POST", "/batiments", { code: "F", cite: "Cité de test", type: "Individuelle", niveaux: 2, chambresParNiveau: 5 })
check("admin : création d'un bâtiment dans une nouvelle cité", r.status === 200, r)
r = await admin("GET", "/chambres")
check("le bâtiment créé a ses 10 chambres individuelles", r.data.chambres.filter((c) => c.batiment === "F").length === 10 && r.data.batiments.find((b) => b.code === "F").total === 10, r.data?.batiments?.find((b) => b.code === "F"))
r = await admin("PATCH", "/cites", { ancien: "Cité de test", nouveau: "Cité annexe" })
r = await boris("GET", "/campagne")
check("cité renommée visible par les étudiants", r.data.cites.some((c) => c.nom === "Cité annexe" && c.places === 10), r.data?.cites)
r = await admin("POST", "/cites", { nom: "Cité des Doctorants" })
check("admin : création d'une cité sans bâtiment", r.status === 200, r)
r = await admin("POST", "/cites", { nom: "cité des doctorants" })
check("cité en double refusée (409)", r.status === 409, r)
r = await gest("POST", "/cites", { nom: "Cité du gestionnaire" })
check("gestionnaire : ne crée pas de cité (403)", r.status === 403, r)
r = await admin("GET", "/chambres")
check("la cité vide figure dans la liste des cités", r.data.cites.includes("Cité des Doctorants") && r.data.cites.includes("Cité annexe"), r.data?.cites)
r = await admin("DELETE", `/cites/${encodeURIComponent("Cité annexe")}`)
check("suppression d'une cité qui a un bâtiment refusée (409)", r.status === 409, r)
r = await admin("DELETE", `/cites/${encodeURIComponent("Cité des Doctorants")}`)
check("suppression d'une cité vide", r.status === 200, r)
r = await admin("PUT", "/parametres", { ...params, options: { ...params.options, maquette3d: false } })
r = await boris("GET", "/campagne")
check("admin : maquette 3D désactivée pour tout le monde", r.data.maquette3d === false, r.data?.maquette3d)
r = await fetch(BASE + "/")
check("accueil public : plus de section campus 3D", !(await r.text()).includes("Repérez"), r.status)
await admin("PUT", "/parametres", params)
r = await boris("GET", "/campagne")
check("maquette 3D réactivée", r.data.maquette3d === true, r.data?.maquette3d)
r = await admin("DELETE", "/batiments/A")
check("suppression d'un bâtiment occupé refusée (409)", r.status === 409, r)
r = await admin("DELETE", "/batiments/F")
check("suppression d'un bâtiment vide", r.status === 200, r)
r = await gest("GET", "/chambres")
check("le registre affiche le nouveau concierge", r.data.batiments.find((b) => b.code === "I").concierge === "Luc Mbarga", r.data?.batiments?.find((b) => b.code === "I"))
r = await admin("GET", "/audit")
check("journal d'audit alimenté", r.data.length > 15 && r.data.some((a) => a.action === "Chambre attribuée"), r.data?.length)

// ── Documents signés, états des lieux, 2FA, limitation de débit ──
await admin("PATCH", `/commission/sessions/${sessionCommission}`, { statut: "Clôturée" })
r = await comm("GET", "/commission/pv")
check("PV de commission signé", r.status === 200 && r.data.donnees.type === "PV" && !!r.data.signature && r.data.verificationUrl.includes("/verification?code="), r)
const codePv = r.data.code
r = await anon("GET", `/verification/${codePv}`)
check("vérification publique du PV sans données nominatives", r.data.valide === true && r.data.type === "PV" && !("pv" in r.data), r)
r = await anon("GET", "/verification/PV-INCONNU-000")
check("PV inconnu : invalide", r.data.valide === false, r)

r = await aline("GET", "/etats-des-lieux")
const edlEntree = r.data.items.find((x) => x.type === "Entrée")
check("étudiante : état des lieux d'entrée ouvert", !!edlEntree && edlEntree.chambre, r.data?.items?.length)
r = await concB("PATCH", `/etats-des-lieux/${edlEntree.id}`, { action: "signer" })
check("concierge d'un autre bâtiment refusé (403)", r.status === 403, r)
r = await concA("POST", "/etats-des-lieux", { dossier: edlEntree.dossier, type: "Entrée", elements: edlEntree.elements, observations: "Constat d’entrée" })
check("le concierge complète le constat avant signature", r.status === 200 && r.data.statut === "En attente de signature", r)
r = await aline("PATCH", `/etats-des-lieux/${edlEntree.id}`, { action: "signer" })
check("signature de l'étudiante", !!r.data.signeEtudiantLe, r)
r = await concA("PATCH", `/etats-des-lieux/${edlEntree.id}`, { action: "signer" })
check("signature de l'agent : état des lieux signé", r.data.statut === "Signé" && !!r.data.signeAgentLe, r)
r = await concA("POST", "/etats-des-lieux", { dossier: edlEntree.dossier, type: "Sortie", elements: edlEntree.elements, observations: "Sortie de test", cautionRetention: 5000 })
check("état des lieux de sortie créé", r.status === 200 && r.data.type === "Sortie" && r.data.cautionRetention === 5000, r)

// ── Vie de la cité : mandats, planning de nettoyage, annonces ──
r = await aline("GET", "/auth/me")
const alineId = r.data.user.id
r = await concA("POST", "/vie-cite/mandats", { userId: alineId, role: "DELEGUE_BATIMENT", batiment: "A" })
check("concierge A nomme une déléguée de bâtiment", r.status === 200 && r.data.role === "DELEGUE_BATIMENT", r)
r = await concB("POST", "/vie-cite/mandats", { userId: alineId, role: "CHEF_PALIER", batiment: "A", niveau: 1 })
check("concierge d'un autre bâtiment ne nomme pas", r.status === 400 || r.status === 403, r)
r = await aline("GET", "/vie-cite")
check("déléguée : mandat visible et gestion autorisée", r.data.mesMandats.some((m) => m.role === "DELEGUE_BATIMENT") && r.data.peutGerer, r.data?.mesMandats)
const samedi = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7)); return d.toISOString().slice(0, 10) })()
r = await aline("POST", "/vie-cite/plannings", { batiment: "A", date: samedi, zone: "Cour", participants: [alineId] })
check("déléguée : planning de nettoyage du week-end créé", r.status === 200 && r.data.participants.length === 1 && r.data.jour === "Samedi", r)
const planningId = r.data.id
const participationId = r.data.participants[0].id
r = await aline("PATCH", `/vie-cite/participants/${participationId}`, { statut: "Présent" })
check("résidente : présence au nettoyage confirmée", r.status === 200, r)
r = await aline("POST", "/vie-cite/annonces", { batiment: "A", titre: "Nettoyage", message: "Samedi 8h." })
check("déléguée : annonce de cité publiée", r.status === 200, r)
r = await aline("GET", "/vie-cite")
check("vie de la cité : planning et annonce visibles", r.data.plannings.some((p) => p.id === planningId) && r.data.annonces.some((a) => a.titre === "Nettoyage"), r.data?.plannings?.length)
const mandatId = r.data.mesMandats[0].id
r = await concA("PATCH", `/vie-cite/mandats/${mandatId}`, { actif: false })
check("concierge : mandat révoqué", r.status === 200, r)

// ── Pilotage administratif P1 ──
r = await admin("GET", "/pilotage/decisionnel")
check("pilotage : KPIs décisionnels", r.status === 200 && r.data.kpis.length >= 5 && r.data.repartition.length > 0, r)
r = await admin("GET", "/pilotage/rapports/nominatif")
check("pilotage : rapport nominatif", r.status === 200 && r.data.entetes.length > 0 && r.data.lignes.length > 0, r)
r = await admin("GET", `/pilotage/grand-livre/${numAline}`)
check("pilotage : grand livre par dossier", r.status === 200 && r.data.dossier === numAline, r)
r = await admin("POST", "/pilotage/charges", { dossier: numAline, type: "Pénalité", libelle: "Test P1", montant: 1000 })
check("pilotage : charge ajoutée", r.status === 200 && r.data.montant === 1000, r)
const chargeId = r.data.id
r = await admin("PATCH", `/pilotage/charges/${chargeId}`, { statut: "Payé" })
check("pilotage : charge réglée", r.status === 200 && r.data.statut === "Payé", r)
r = await concA("POST", "/pilotage/cles", { dossier: numAline, numeroCle: "TEST-P1", type: "Chambre", caution: 5000 })
check("pilotage : clé remise", r.status === 200 && r.data.numeroCle === "TEST-P1", r)
const cleId = r.data.id
r = await concA("PATCH", `/pilotage/cles/${cleId}`, { action: "restituer" })
check("pilotage : clé restituée", r.status === 200 && !!r.data.restitutionLe, r)
r = await admin("GET", "/pilotage/maintenance")
const ticketId = r.data[0]?.id
if (ticketId) {
  r = await admin("PATCH", `/pilotage/maintenance/${ticketId}`, { slaCible: "2026-12-31 18:00", statut: "En cours" })
  check("pilotage : SLA du ticket mis à jour", r.status === 200, r)
}
r = await admin("POST", "/pilotage/modeles", { nom: `Modèle ${Date.now()}`, canal: "SMS", sujet: "Test", message: "Message" })
check("pilotage : modèle de message créé", r.status === 200 && !!r.data.id, r)
const modeleId = r.data.id
r = await admin("DELETE", `/pilotage/modeles/${modeleId}`)
check("pilotage : modèle de message supprimé", r.status === 200, r)
r = await admin("GET", "/pilotage/securite")
check("pilotage : matrice de permissions", r.status === 200 && r.data.permissions.length > 0, r)
r = await admin("GET", "/pilotage/audit?module=paiement")
check("pilotage : audit filtrable", r.status === 200 && Array.isArray(r.data.items), r)

// ── Services P2 ──
const fichierCoffre = (await upload(admin)).data.id
r = await admin("POST", "/p2/documents", { dossier: numAline, nom: "Attestation test", type: "Attestation", fileId: fichierCoffre })
check("P2 : document déposé au coffre", r.status === 200 && r.data.statut === "Brouillon", r)
const documentId = r.data.id
r = await aline("GET", `/files/${fichierCoffre}`)
check("P2 : la destinataire peut télécharger le document", r.status === 200, r.status)
r = await aline("POST", `/p2/documents/${documentId}/signer`)
check("P2 : document signé par l'étudiante", r.status === 200 && r.data.statut === "Signé" && !!r.data.signature, r)
r = await concA("GET", "/p2/front-desk")
check("P2 : front desk concierge", r.status === 200 && Array.isArray(r.data.visiteurs), r)
r = await concA("POST", "/p2/visiteurs", { nom: "Visiteur test", dossier: numAline, motif: "Test" })
check("P2 : visiteur enregistré", r.status === 200 && !!r.data.id, r)
const visiteurId = r.data.id
r = await concA("PATCH", `/p2/visiteurs/${visiteurId}`)
check("P2 : sortie du visiteur", r.status === 200, r)
r = await admin("GET", "/p2/attente")
check("P2 : liste d'attente", r.status === 200 && Array.isArray(r.data.items), r)
r = await admin("POST", "/p2/loterie")
check("P2 : loterie tirée", r.status === 200, r)
r = await aline("POST", "/p2/colocations", { camaradeMatricule: mat, message: "Test P2" })
check("P2 : demande de colocation", r.status === 200 && r.data.statut === "En attente", r)
r = await aline("POST", "/p2/incidents", { type: "Bien-être", gravite: "Normale", description: "Test P2" })
check("P2 : incident déclaré", r.status === 200 && !!r.data.id, r)
const incidentId = r.data.id
r = await admin("PATCH", `/p2/incidents/${incidentId}`, { statut: "Médiation", suivi: "Suivi test" })
check("P2 : incident suivi", r.status === 200, r)
r = await concA("POST", "/p2/actifs", { batiment: "A", chambre: "A-204", nom: "Lit test", categorie: "Mobilier", valeur: 1000 })
check("P2 : actif inventorié", r.status === 200 && !!r.data.id, r)
const actifId = r.data.id
r = await concA("PATCH", `/p2/actifs/${actifId}`, { etat: "Usé" })
check("P2 : actif mis à jour", r.status === 200 && r.data.etat === "Usé", r)
r = await aline("POST", "/p2/besoins", { type: "Handicap", description: "Test accessibilité", contactUrgence: "690000000" })
check("P2 : besoin spécifique déclaré", r.status === 200 && !!r.data.id, r)
const besoinId = r.data.id
r = await concA("PATCH", `/p2/besoins/${besoinId}`, { statut: "Pris en compte" })
check("P2 : besoin pris en compte", r.status === 200, r)

for (let i = 0; i < 5; i++) await anon("POST", "/auth/login", { identifiant: "limite-e2e@test.local", motDePasse: "mauvais" })
r = await anon("POST", "/auth/login", { identifiant: "limite-e2e@test.local", motDePasse: "mauvais" })
check("limitation de débit persistante (429)", r.status === 429, r.status)
const dbLimite = new DatabaseSync(path.join(DATA_DIR, "dcou.db"))
dbLimite.prepare("DELETE FROM rate_limits WHERE cle = ?").run("login:identifiant:limite-e2e@test.local")
dbLimite.close()

// ── CSRF, déconnexion ──
r = await fetch(BASE + "/api/auth/logout", { method: "POST", headers: { origin: "https://evil.example" } })
check("requête d'une autre origine refusée (403)", r.status === 403, r.status)
await etu("POST", "/auth/logout")
r = await etu("GET", "/dossiers")
check("après déconnexion : accès refusé (401)", r.status === 401, r)

console.log(`\n${ok} réussis, ${ko} échoués`)
process.exit(ko ? 1 : 0)
