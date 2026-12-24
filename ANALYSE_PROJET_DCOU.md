# Rapport d'analyse et de remédiation — DCOU Digital Platform (UY1)
*Direction du Centre des Œuvres Universitaires — Université de Yaoundé I*
*Révision du 18 décembre 2026*

---

## 1. Résumé exécutif

| Domaine | État actuel | Commentaire |
| :--- | :---: | :--- |
| **Type de projet** | Application full-stack | Next.js 16 (App Router), API Route Handlers, Tailwind v4, three.js, jsPDF. |
| **Backend** | En place | `app/api/[...path]/route.ts`, routeur interne, 58 routes, validation et RBAC. |
| **Base de données** | En place | SQLite via `node:sqlite`, schéma versionné et migrations dans `lib/server/db.ts`. |
| **Persistance** | Réelle | SQLite pour les données, disque pour les pièces et archives (`data/uploads`). |
| **Authentification** | En place | Sessions en base, cookie `httpOnly`, mots de passe `scrypt`, limitation de débit persistante, 2FA TOTP. |
| **Sécurité applicative** | Renforcée | RBAC centralisé, contrôle d'origine CSRF, cloisonnement des fichiers, webhook HMAC horodaté, fichiers chiffrés au repos. |
| **Intégrations externes** | Interfaces + simulation | Mobile Money, SMS/email et OCR sont derrière des interfaces ; seuls les pilotes de simulation sont fournis. |
| **Build de production** | OK | `next build` compile 36 pages + API ; `tsc --noEmit` sans erreur. |
| **Tests API** | OK | `scripts/e2e-api.mjs` : 214 vérifications réussies sur 214 sur une base neuve ; Vitest et Playwright complètent la couverture. |
| **Responsive** | Validé en navigateur headless | Shell étudiant mobile/desktop ; 320–360 px et 3D mobile vérifiés par Playwright. Reste : appareils mobiles réels. |

---

## 2. Périmètre fonctionnel par module

### 2.1. M1 — Dossiers de logement et candidature
- **Fonctionnel** : dépôt réel via `POST /api/dossiers`, pièces obligatoires contrôlées côté serveur (CNI, acte de naissance, reçu selon ancien/nouveau, photos 4×4), doublons refusés, fiche de logement structurée, engagement et déclaration obligatoires, pièces stockées sur disque, historique du dossier, fiche PDF et impression.
- **Reste** : OCR réel de la fiche (le formulaire est pré-rempli depuis le compte), stockage objet S3, contrôle du matricule auprès de la scolarité.

### 2.2. M2 — Commission d'attribution numérique
- **Fonctionnel** : sessions, émargement, quorum, critères de score paramétrables, votes persistés, un compte nominatif par membre, votant déduit de la session (aucune usurpation possible), majorité absolue des présents, décision collégiale, procès-verbal PDF signé avec QR code de vérification.
- **Reste** : rien de bloquant côté métier.

### 2.3. M3 — Paiements et encaissements
- **Fonctionnel** : initiation Mobile Money ou versement guichet, réservation atomique avant appel opérateur, anti-double-clic, plafond sur le solde engagé, webhook signé HMAC-SHA256 avec horodatage et tolérance de 5 minutes, idempotence, validation comptable, reçu numérique PDF signé avec QR code, vérification publique par code ou reçu.
- **Reste** : intégration réelle MTN MoMo / Orange Money / agrégateur, réconciliation bancaire.

### 2.4. M4 — Registre des bâtiments et chambres
- **Fonctionnel** : registre temps réel, création/modification de bâtiments, chambres et cités, contrôle de capacité, refus de passer un bâtiment en chambres individuelles s'il héberge des chambres partagées, propagation du renommage des cités, maquette 3D synchronisée avec les données du registre.
- **Reste** : validation de la maquette sur appareils mobiles réels.

### 2.5. M5 — Renouvellement automatisé
- **Fonctionnel** : réponse étudiant persistée, validation automatique si le résident est à jour et conserve sa chambre, sinon passage en attente, traitement par le personnel, libération de chambre, relances et notifications.
- **Reste** : aucune intégration SMS/email réelle.

### 2.6. M6 — Notifications et alertes
- **Fonctionnel** : journal des communications, envoi ciblé, déclencheurs automatiques, boîte de réception étudiant, respect de l'option `notificationsSms` (la boîte reste alimentée, l'envoi externe est conditionné).
- **Reste** : fournisseurs SMS/email réels (Africa's Talking, Termii, Resend, etc.).

### 2.7. M7 — Activités et vie de la cité
- **Fonctionnel** : publication d'activités par le personnel autorisé, inscriptions et désinscriptions étudiantes persistées, contrôle des places, réservation aux résidents.
- **Reste** : gestion complète des associations (membres, bureau) non implémentée.

### 2.8. M8 — Infrastructures et maintenance
- **Fonctionnel** : signalement étudiant réservé aux résidents, localisation d'office selon la chambre, assignation, changement de statut, notification à la résolution, périmètre concierge limité à son bâtiment.
- **Reste** : photos de ticket réelles côté interface à généraliser, intégration à un outil de maintenance externe.

### 2.9. M9 — Archives administratives
- **Fonctionnel** : versement et téléchargement réels, contrôle des catégories par rôle, pièces stockées sur disque.
- **Reste** : stockage objet S3.

### 2.10. M10 — Paramètres et gestion d'équipe
- **Fonctionnel** : campagne, dates, tarifs, options, établissements, cités, équipe, invitation avec mot de passe provisoire, désactivation, journal d'audit, amorçage production sécurisé, 2FA TOTP, limitation de débit persistante, logs structurés et `/api/health`.
- **Reste** : OTP par SMS si un fournisseur SMS est branché ; supervision externe.

### 2.11. M11 — États des lieux d'entrée/sortie
- **Fonctionnel** : ouverture automatique à l'attribution d'une chambre, contrôle par élément, compteurs eau/électricité, observations, retenue sur caution à la sortie, signatures de l'étudiant et de l'agent, contestation étudiante, comparaison entrée/sortie, accès limité au résident, au concierge du bâtiment et aux gestionnaires.
- **Reste** : export PDF signé de l'état des lieux, photos des éléments.

### 2.12. M12 — Vie de la cité, délégations et nettoyage
- **Fonctionnel** : mandats de délégué de bâtiment et de chef de palier nommés par le concierge (ou l'administration), révocation, planning obligatoire de nettoyage des week-ends (samedi ou dimanche) avec rotation automatique des résidents, présence/excuse, clôture du planning, annonces de cité alimentant la boîte de réception des résidents.
- **Reste** : notification SMS/email réelle des convocations, gestion complète des associations. 

---

## 3. Architecture backend actuelle

- **Point d'entrée API** : `app/api/[...path]/route.ts` transmet les requêtes à `lib/server/http.ts`.
- **Routeur** : `lib/server/routes/core.ts` (auth, fichiers, dossiers, chambres, paiements) et `lib/server/routes/modules.ts` (commission, renouvellements, notifications, activités, tickets, archives, paramètres, équipe, dashboard).
- **Base** : `lib/server/db.ts` définit le schéma SQLite et les migrations (`SCHEMA_VERSION = 10`). Le fichier est créé au premier démarrage dans `DCOU_DATA_DIR` (défaut : `./data`, repli `/tmp/dcou-data` sur Vercel en lecture seule). Si `DCOU_DATABASE_URL` est fourni, libSQL/Turso sert de base persistante avec une réplique locale.
- **Domaine** : `lib/server/domain.ts` centralise le circuit des statuts, l'attribution, les notifications, le calcul des soldes et les règles de registre.
- **Authentification** : sessions en base, cookie `dcou_session` `httpOnly`/`SameSite=Lax`/`Secure` en production, mots de passe `scrypt`.
- **RBAC** : table `ACCES` dans `lib/types.ts`, appliquée côté API et reprise par la navigation.
- **Fichiers** : stockage hors racine web dans `DCOU_DATA_DIR/uploads`, chiffrement AES-256-GCM au repos, contrôle extension + taille + signature binaire, accès filtré par rôle et par objet.
- **Documents** : reçus et PV signés par HMAC-SHA256, vérifiables publiquement par code ou QR code.
- **Audit** : table `audit_log` alimentée par les décisions et actions sensibles.
- **Fournisseurs** : `lib/server/providers.ts` expose les interfaces de paiement, messagerie et OCR ; le pilote par défaut est la simulation.

### 3.1. Contrats sensibles à connaître
- Un membre de commission ne peut voter qu'avec son compte ; le nom envoyé dans le corps ne peut pas désigner un autre membre.
- La commission ne voit que les dossiers transmis (`commission_statut IS NOT NULL`) et leurs pièces.
- Le webhook de paiement exige `x-timestamp` et `x-signature` : HMAC-SHA256 de `${timestamp}.${rawBody}`, tolérance de 300 secondes.
- Les versements `En cours` comptent dans le plafond du solde ; seul un paiement `Confirmé` réduit le solde affiché.
- Après attribution (`Attribué`), un étudiant ne peut plus ajouter de pièce.
- L'attribution automatique respecte le type et la cité demandés, complète les chambres entamées et n'y mélange pas les sexes.
- En production, une base vide sans `DCOU_SEED_DEMO=1` exige `DCOU_ADMIN_EMAIL` et `DCOU_ADMIN_PASSWORD` et démarre avec une campagne fermée et des options neutres.

---

## 4. Corrections d'audit appliquées

- **Campagne** : fenêtre évaluée avec la date du jour à Douala (`Africa/Douala`) et `depotOuvert` ; unicité des dossiers actifs par étudiant et par campagne.
- **Commission** : comptes nominatifs pour les cinq membres, votes liés au compte connecté, refus des usurpations et des votes de membres absents, quorum recalculé sur les présents rattachés à un compte.
- **Fichiers** : la commission ne lit que les pièces des dossiers transmis ; les photos restent réservées au comptable et au concierge de son bâtiment.
- **Paiements** : réservation atomique avant provider, revérification sous transaction, webhook signé et idempotent, audit des règlements.
- **Seed et production** : mot de passe de démonstration via `DCOU_DEMO_PASSWORD`, amorçage production sécurisé, comptes concierges et membres de commission créés par migration.
- **Attribution** : 22 chambres uniques attribuées dans le seed, fiche de logement complète, prise en compte du sexe pour les chambres communes.
- **Notifications** : l'option SMS est respectée ; la boîte étudiant reste toujours alimentée.
- **Bâtiments et cités** : renommage de cité propagé aux tables liées, changement de type de bâtiment contrôlé et synchronisé avec les capacités.
- **Cache client** : les mutations attendent l'invalidation/le rafraîchissement des stores concernés.
- **Espace étudiant** : shell mobile + sidebar desktop, redirections par session/rôle, largeurs et grilles adaptées, garde sur la fiche admin, recherche mobile admin.
- **3D** : catalogue initial synchronisé avec le seed, surcharge par le registre, chambres dynamiques selon type, capacité et occupation.
- **Paiement étudiant** : téléphone non requis pour le versement guichet, message adapté et bandeau distinguant paiement confirmé et déclaration enregistrée.
- **Dépôt** : pièces requises locales au formulaire, formats et tailles alignés sur l'API (10 Mo), doublons refusés.

---

## 5. Intégrations externes

| Intégration | État | Comportement actuel | Point de remplacement |
| :--- | :---: | :--- | :--- |
| Mobile Money | Développement uniquement | Simulation bloquée en production ; versement guichet validé séparément par la comptabilité | `lib/server/providers.ts` → `paymentProvider` |
| SMS / email | Simulée | Message dans la boîte étudiant, journalisation console | `lib/server/providers.ts` → `sendMessage` |
| OCR fiche | Local, activable | Tesseract en français sur JPG/PNG, suggestions à confirmer dans le formulaire | `lib/server/ocr.ts` |
| Stockage fichiers | Local | Disque `DCOU_DATA_DIR/uploads` | Remplacer par S3/Supabase Storage |
| Base de données | SQLite | `node:sqlite`, adapté démo/pilote | PostgreSQL pour la production |

---

## 6. Sécurité, rôles et conformité

| Axe | État actuel | Exigence production restante |
| :--- | :---: | :--- |
| **RBAC** | En place | Revoir les habilitations à chaque évolution métier. |
| **Sessions** | En place | Rotation de session, politique de mot de passe renforcée. |
| **Mots de passe** | `scrypt` | Aucun changement bloquant. |
| **Protection CSRF** | Contrôle d'origine sur les mutations | Conserver derrière un reverse proxy correctement configuré. |
| **Webhook paiement** | HMAC + horodatage | Gérer la rotation du secret et la supervision des rejets. |
| **Données personnelles** | Fichiers locaux non chiffrés | Chiffrement au repos, S3 privé, purge et durée de conservation. |
| **2FA / OTP** | Absent | OTP SMS pour les connexions et paiements sensibles. |
| **Rate limiting** | En mémoire pour le login | Limitation persistante (Redis) et protection DDoS. |
| **Audit** | Table SQLite | Export inviolable/supervision ; ne pas confondre avec une chaîne cryptographique. |
| **Matricule** | Contrôle de forme | Vérification auprès de la scolarité. |

---

## 7. Matrice synthétique

| Fonctionnalité | Frontend | Backend | Reste à faire |
| :--- | :---: | :---: | :--- |
| Navigation et design system | OK | N/A | Valider le rendu 320–360 px et l'impression. |
| Demande et suivi de dossier | OK | OK | OCR réel, S3, contrôle scolarité. |
| Commission et votes | OK | OK | PV signé avec QR code. |
| Paiements et reçus | OK | OK | Passerelle réelle, reçu signé. |
| Registre chambres et cités | OK | OK | Bâtiments hors seed dans la 3D. |
| Renouvellement | OK | OK | SMS/email réels. |
| Notifications | OK | OK | Fournisseurs SMS/email. |
| Activités | OK | OK | Gestion des associations. |
| Infrastructures et tickets | OK | OK | Photos et outil de maintenance externe. |
| Archives | OK | OK | S3 et chiffrement. |
| Paramètres et équipe | OK | OK | OTP, rate limiting persistant. |
| 3D campus et chambres | OK | OK | Test sur mobile réel. |

---

## 8. Feuille de route restante

### Priorité 1 — Intégrations et production
1. Brancher les fournisseurs réels Mobile Money, SMS/email et OCR derrière les interfaces existantes.
2. Ajouter OTP, limitation de débit persistante et chiffrement des pièces au repos.
3. Basculer sur PostgreSQL et un stockage objet privé (S3/Supabase).

### Priorité 2 — Documents et exploitation
4. Générer un reçu et un PV signés avec QR code de vérification.
5. Ajouter supervision, sauvegardes et rotation des secrets.
6. Mettre en place une politique de conservation/purge des pièces.

### Priorité 3 — Qualité
7. Vérifier le responsive 320–360 px et l'impression sur navigateurs réels.
8. Ajouter Vitest/Playwright, tests de charge et lint (`eslint` à déclarer).
9. Compléter la 3D pour les bâtiments créés hors catalogue initial.

---

## 9. Vérification

- `node node_modules/typescript/bin/tsc --noEmit` : OK.
- `node node_modules/next/dist/bin/next build` : OK, 24 routes générées.
- `scripts/e2e-api.mjs` : **195 réussis / 0 échoué** sur une base neuve avec :
  - `DCOU_DATA_DIR` isolé,
  - `DCOU_SEED_DEMO=1`,
  - `DCOU_DEMO_PASSWORD`,
  - `PAYMENT_WEBHOOK_SECRET`.
- L'e2e couvre : accès et RBAC, cloisonnement étudiant, pièces obligatoires et doublons, cloisonnement des fichiers (dont commission avant/après transmission), circuit d'instruction, votes par comptes nominatifs, usurpation/absent, attribution sexo-homogène, paiements, webhook signé et rejeu idempotent, reçu public, renouvellement, recours, activités, tickets, archives, paramètres, équipe, cités/bâtiments, audit, CSRF et déconnexion.
- **Non vérifié dans cette passe** : rendu navigateur 320–360 px, 3D sur mobile réel, charge concurrente.
- **Outillage** : `corepack pnpm run lint` échoue car `eslint` n'est pas déclaré ; `corepack pnpm install --frozen-lockfile` échoue avec `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH` à cause des `pnpm.overrides`. Utiliser `node node_modules/...` pour les commandes locales.

---

## 10. Comptes de démonstration et lancement

Comptes créés au premier démarrage en mode démo (mot de passe commun : `DCOU_DEMO_PASSWORD`, `dcou2025` par défaut hors production) :

| Rôle | Identifiant |
| :--- | :--- |
| Administrateur | `d.abena@dcou.uy1.cm` |
| Gestionnaire dossiers | `p.nkolo@dcou.uy1.cm` |
| Agent comptable | `h.tchami@dcou.uy1.cm` |
| Commission — président | `j.essama@dcou.uy1.cm` |
| Commission — membre | `m.nkolo@dcou.uy1.cm` |
| Commission — membre | `c.abega@dcou.uy1.cm` |
| Commission — secrétaire | `b.owona@dcou.uy1.cm` |
| Commission — membre absent | `r.tchouamou@dcou.uy1.cm` |
| Concierge (a, b, c, d, e, g, i, l) | `concierge.a@dcou.uy1.cm` |
| Étudiante | `21A0457UY1` |

Lancement local :

```bash
pnpm dev
```

Build et e2e sur une base isolée (PowerShell) :

```powershell
node node_modules/next/dist/bin/next build
$env:DCOU_DATA_DIR = ".tmp-e2e"
$env:DCOU_SEED_DEMO = "1"
$env:DCOU_DEMO_PASSWORD = "dcou2025"
$env:PAYMENT_WEBHOOK_SECRET = "test-secret"
node node_modules/next/dist/bin/next start -p 3111
# dans un autre terminal, avec les mêmes variables d'environnement :
node scripts/e2e-api.mjs
```

Repartir de zéro : arrêter le serveur puis supprimer le dossier `data/` ou le dossier `DCOU_DATA_DIR`.
