# Plan d'avancement — DCOU Digital Platform (UY1)

*Révision du 21 décembre 2026. Complète `ANALYSE_PROJET_DCOU.md`.*

Légende : `OK` fait · `EN COURS` en cours · `A FAIRE` à faire · `EXTERNE` nécessite un compte/identifiant externe

---

## 1. État général

| Domaine | État | Commentaire |
| :--- | :---: | :--- |
| Frontend Next.js 16 / Tailwind v4 | OK | 36 pages, espaces étudiant et DCOU, actualités publiques. |
| API et règles métier | OK | 129 routes, RBAC, audit, validation serveur. |
| Base SQLite (`node:sqlite`) / libSQL | OK | Schéma v13, migrations, seed et réplique Turso optionnelle via `DCOU_DATABASE_URL`. |
| Auth et sessions | OK | Cookie `httpOnly`, `scrypt`, sessions en base, limitation de débit persistante, 2FA TOTP. |
| Paiements et webhook | OK | Réservation atomique, HMAC horodaté, idempotence, validation comptable, reçu signé + QR, séparation des tâches. |
| Responsive étudiant | OK | 320–360 px vérifiés par Playwright ; 3D mobile contrôlée en navigateur headless. |
| Intégrations réelles | EXTERNE | Mobile Money, SMS/email et OCR restent simulés derrière des interfaces. |
| Build | OK | `next build` (36 pages + API) et `tsc --noEmit` passent. |
| E2E API | OK | 240/240 sur base neuve. |
| Tests unitaires / navigateur / charge | OK | Vitest 5/5, Playwright 14/14, charge 8 clients sans erreur. |
| Lint | OK | ESLint configuré ; 0 erreur (avertissements de code existant). |

---

## 2. Ce qui a été corrigé lors de l'audit

### 2.1. Sécurité et règles métier
- **Campagne** : ouverture et fenêtre de dépôt évaluées avec la date du jour à Douala ; un seul dossier actif par étudiant et par campagne.
- **Commission** : un compte nominatif par membre, vote lié au compte connecté, refus d'usurpation et de vote d'un absent, quorum recalculé.
- **Fichiers** : accès de la commission limité aux pièces des dossiers transmis ; photos réservées au comptable et au concierge du bâtiment.
- **Paiements** : ligne `En cours` réservée atomiquement avant l'appel opérateur, revérification sous transaction, webhook HMAC-SHA256 avec horodatage et tolérance de 5 minutes, idempotence.
- **Seed production** : base vide hors démo → `DCOU_ADMIN_EMAIL` + `DCOU_ADMIN_PASSWORD`, campagne fermée, options neutres ; démo en production uniquement avec `DCOU_SEED_DEMO=1` et `DCOU_DEMO_PASSWORD`.
- **Attribution** : 22 chambres uniques dans le seed, fiche de logement complète, chambres communes sexo-homogènes.
- **Bâtiments et cités** : renommage de cité propagé aux tables liées ; changement de type de bâtiment contrôlé et synchronisé avec les capacités.
- **Notifications** : l'option `notificationsSms` conditionne l'envoi externe ; la boîte étudiant reste alimentée.
- **Dépôt** : pièces requises contrôlées côté serveur (CNI, acte, reçu selon ancien/nouveau, photos), doublons refusés, ajout de pièce bloqué après attribution.

### 2.2. Frontend et expérience
- **Cache client** : les mutations attendent l'invalidation/le rafraîchissement des stores (`api.ts`, `stores.ts`, `dossier-store.ts`, `payment-store.ts`).
- **Renouvellement** : statut réel `Validé`/`En attente` affiché, doublon de composant/state supprimé.
- **Paiement étudiant** : téléphone non requis pour le versement guichet ; bandeau succès distinguant paiement confirmé et déclaration enregistrée.
- **Uploader** : limite portée à 10 Mo, alignée avec l'API.
- **Demande** : pièces et niveaux locaux au formulaire, plus d'import client de `mock-data.ts`.
- **Shell étudiant** : header/bottom-nav mobiles, sidebar desktop avec sections Logement/Démarches/Vie des cités, profil et déconnexion.
- **Gardes** : layout étudiant et fiche admin vérifient session et rôle ; redirections adaptées.
- **Responsive** : largeurs et grilles revues sur dashboard, activités, dossier, recours, signalement, paiement, renouvellement et demande.
- **Admin** : recherche dossiers mobile ajoutée dans `DcouShell`.
- **3D campus** : bâtiments par défaut synchronisés avec le seed ; surcharge par le registre.
- **3D chambre** : places, occupation et lits conditionnels selon le type et la capacité.

---

## 3. Phases

### Phase A — Frontend
| # | Tâche | État |
|---|---|---|
| A1 | Corriger les erreurs TypeScript, build propre | OK |
| A2 | Harmoniser cités / bâtiments dans les données | OK |
| A3 | Connexion, inscription étudiant, déconnexion, garde de rôle | OK |
| A4 | Coquille admin : recherche, notifications, profil | OK |
| A5 | Coquille étudiant : navigation mobile/desktop | OK |
| A6 | Tableau de bord `/dcou` sur données réelles | OK |
| A7 | Chambres : création, édition, maintenance, occupants | OK |
| A8 | Renouvellements : valider / refuser / relancer | OK |
| A9 | Notifications : envoi réel, déclencheurs | OK |
| A10 | Activités : publication, inscription étudiant | OK |
| A11 | Infrastructures : tickets, assignation, statut | OK |
| A12 | Archives : téléversement et téléchargement | OK |
| A13 | Paramètres : campagne, tarifs, équipe, audit | OK |
| A14 | Pages étudiant : signalement, recours, notifications | OK |
| A15 | Vérification publique de reçu | OK |
| A16 | `not-found`, `error` | OK |
| A17 | Responsive 320–360 px et impression | OK (Playwright, navigateur headless) |

### Phase B — Backend
| # | Tâche | État |
|---|---|---|
| B1 | Schéma SQLite + données initiales | OK |
| B2 | Auth, sessions, inscription, RBAC | OK |
| B3 | Dossiers : dépôt, détail, statut, pièces, recours | OK |
| B4 | Chambres : attribution transactionnelle et anti-sur-occupation | OK |
| B5 | Paiements : initiation, validation, webhook HMAC, vérification | OK |
| B6 | Commission : sessions, émargement, critères, votes | OK |
| B7 | Renouvellements, activités, tickets, notifications, archives, paramètres, équipe | OK |
| B8 | Stockage disque et contrôle d'accès aux fichiers | OK |
| B9 | Audit et statistiques du tableau de bord | OK |
| B10 | Amorçage production et migrations | OK |

### Phase C — Liaison front ↔ back
| # | Tâche | État |
|---|---|---|
| C1 | Client HTTP commun et hook de session | OK |
| C2 | Stores branchés sur l'API | OK |
| C3 | Pages des modules M1 à M10 branchées | OK |
| C4 | Parcours complet dépôt → examen → vote → attribution → paiement → reçu | OK (e2e) |

### Phase D — Reste à faire
| Tâche | État |
|---|---|
| Mobile Money réel (MTN MoMo / Orange Money / agrégateur) | EXTERNE |
| SMS (Africa's Talking, Termii…) et email (Resend…) réels | EXTERNE |
| OCR réel de la fiche d'information | EXTERNE |
| PostgreSQL + stockage objet (S3/Supabase) | EXTERNE |
| Contrôle du matricule auprès de la scolarité | EXTERNE |
| Reçu et PV signés avec QR code | OK |
| État des lieux d'entrée/sortie | OK |
| Mandats de délégué de bâtiment / chef de palier, nettoyage des week-ends et annonces de cité | OK |
| OTP/2FA, limitation de débit persistante, chiffrement au repos, observabilité | OK (TOTP, SQLite, AES-256-GCM, logs JSON + `/api/health`) |
| Vitest + Playwright, charge concurrente | OK |
| ESLint et remise en ordre du lockfile pnpm | OK (`pnpm install --frozen-lockfile` passe) |
| Bâtiments hors seed dans la scène 3D | OK |
| Actions de commission et de renouvellement en popup | OK |
| Équipe & accès en page séparée, paramètres en onglets | OK |
| Actualités publiées par les responsables + historique multi-campagnes en lecture seule | OK |
| Optimisation des interactions (3D plafonnée à 30 fps, invalidation ciblée) | OK |
| Pilotage P1 (décisionnel, rapports, grand livre, clés, SLA, communication, sécurité, audit) | OK (MVP) |
| Services P2 (coffre-fort documentaire, front desk, attente/loterie, colocation, incidents, actifs, accessibilité, PWA) | OK (MVP) |
| Revue de `app/etudiant/fiche/page.tsx` (`dossiers[0]`) | OK (aucune correction nécessaire) |
| Validation sur appareils mobiles réels | A FAIRE |

---

## 4. État de vérification (21 décembre 2026)

- `tsc --noEmit` : 0 erreur.
- `next build` : OK, **36 pages** + API.
- `scripts/e2e-api.mjs` : **240 réussis / 0 échoué** sur base neuve.
  - Droits par rôle et cloisonnement.
  - Dépôt, pièces obligatoires, doublons, ajout après attribution.
  - Fichiers commission avant/après transmission, comptable/concierge, chiffrement au repos et déchiffrement à la lecture.
  - Circuit d'instruction, votes par comptes nominatifs, usurpation/absent, majorité.
  - Attribution automatique sexo-homogène, registre, chambres complètes/maintenance.
  - Paiements, webhook signé et rejeu idempotent, validation comptable.
  - Reçu public signé, PV de commission signé, vérification par code/QR.
  - États des lieux d'entrée/sortie, signatures étudiante et agent.
  - Mandats de délégué de bâtiment, planning de nettoyage, présence et annonces de cité.
  - Limitation de débit persistante, renouvellement, recours, activités, tickets.
  - Archives, paramètres, équipe, cités/bâtiments, audit, CSRF, déconnexion.
- `pnpm test` : **5 tests Vitest** (TOTP, scoring).
- `pnpm test:e2e` : **14 tests Playwright** (accueil, connexion, rôles, 320–360 px, 3D mobile, bâtiment hors seed, vie de la cité, popups, équipe/onglets, actualités, historique).
- `pnpm test:charge` : 8 clients concurrents sur `/api/dashboard`, 0 erreur (mesure locale indicative).
- `pnpm lint` : 0 erreur (avertissements sur du code existant).
- `pnpm install --frozen-lockfile` : OK.
- Non vérifié : appareils mobiles réels et charge en environnement de production.

### Ce qui reste simulé
| Élément | Comportement actuel | Fichier à remplacer |
|---|---|---|
| Mobile Money | Simulation en développement uniquement ; en production, seul le versement guichet reste disponible | `lib/server/providers.ts` → `paymentProvider` |
| SMS / email | Boîte étudiant + journal console | `lib/server/providers.ts` → `sendMessage` |
| Archives historiques | Références de l'ancien registre, sans fichier | — |
| Données initiales | 48 dossiers de démonstration | `lib/server/seed.ts` |

### Points d'attention
- **Français / anglais** : le sélecteur conserve le choix sur cet appareil. Les libellés, messages courants et exports suivent la langue choisie ; les notes, annonces et autres textes saisis restent dans leur langue d’origine. Le libellé officiel à signer sur la fiche PDF reste en français.
- **Numérisation** : caméra ou import de fichier. L’OCR local en français s’active dans les paramètres ; l’étudiant confirme les suggestions lui-même. Voir `SECURITY-OPS.md` pour les contrôles 4 × 4 et les réglages d’hébergement.
- **Inscription étudiant** : le matricule est contrôlé sur sa forme, pas auprès de la scolarité.
- **`node:sqlite`** : adapté démo/pilote ; passer à PostgreSQL en production.
- **Vercel** : filesystem en lecture seule → repli sur `/tmp/dcou-data`, données éphémères. Définir `DCOU_SEED_DEMO=1` + `DCOU_DEMO_PASSWORD` (démo) ou `DCOU_ADMIN_EMAIL`/`DCOU_ADMIN_PASSWORD`, ou héberger la base ailleurs.
- **Fichiers** : chiffrés au repos (AES-256-GCM) ; en production, fournir `DCOU_FILE_ENCRYPTION_KEY` et un stockage objet privé.
- **Documents signés** : `DCOU_DOCUMENT_SECRET` recommandé en production (sinon secret généré et conservé en base).
- **Seed démo en production** : ne l'activer qu'avec `DCOU_SEED_DEMO=1` et un `DCOU_DEMO_PASSWORD` fort.
- **Compte admin** : `DCOU_ADMIN_EMAIL`/`DCOU_ADMIN_PASSWORD` sont appliqués au démarrage même si la base existe déjà (création ou réalignement du mot de passe).
- **Sessions sur réplique libSQL** : si une session n'est pas trouvée localement, la réplique se synchronise avant de renvoyer 401 ; cela évite les déconnexions après quelques secondes.

---

## 5. Lancer le projet

```bash
pnpm dev            # http://localhost:3000
```

Variables utiles (voir `.env.example`) :

- `DCOU_DATA_DIR` : dossier SQLite + uploads (repli `/tmp/dcou-data` sur Vercel).
- `DCOU_DATABASE_URL` + `DCOU_DATABASE_TOKEN` : base libSQL/Turso persistante (réplique locale dans `DCOU_DATA_DIR`).
- `DCOU_SYNC_PERIOD` : intervalle de synchronisation de la réplique, en secondes (défaut 5).
- `DCOU_DB_DRIVER=libsql` : force le pilote libSQL en local (test).
- `PAYMENT_WEBHOOK_SECRET` : secret HMAC du webhook.
- `DCOU_DOCUMENT_SECRET` : secret HMAC des reçus/PV signés (facultatif, sinon généré en base).
- `DCOU_FILE_ENCRYPTION_KEY` : clé AES-256-GCM des fichiers (facultatif, sinon générée en base).
- `DCOU_SEED_DEMO=1` + `DCOU_DEMO_PASSWORD` : jeu de démonstration en production.
- `DCOU_ADMIN_EMAIL` + `DCOU_ADMIN_PASSWORD` : base neuve en production sans démo.

Autres commandes :

```bash
pnpm test           # Vitest
pnpm test:e2e       # Playwright (démarre le serveur sur 3003)
pnpm test:charge    # charge API (serveur déjà lancé)
pnpm test:reset     # supprime les bases SQLite de test persistantes
pnpm lint           # ESLint
```

Les bases de test sont des fichiers SQLite persistants : `.tmp-playwright` est conservé entre les exécutions Playwright et `.tmp-e2e` entre les runs API. `pnpm test:reset` les supprime explicitement.

Repartir de zéro : arrêter le serveur puis supprimer `data/` ou `DCOU_DATA_DIR`.

Rejouer l'e2e sur une base isolée (PowerShell) :

```powershell
node node_modules/next/dist/bin/next build
$env:DCOU_DATA_DIR = ".tmp-e2e"
$env:DCOU_SEED_DEMO = "1"
$env:DCOU_DEMO_PASSWORD = "dcou2025"
$env:PAYMENT_WEBHOOK_SECRET = "test-secret"
node node_modules/next/dist/bin/next start -p 3111
# dans un autre terminal, avec les mêmes variables :
node scripts/e2e-api.mjs
```

### Organisation du code
| Emplacement | Rôle |
|---|---|
| `lib/types.ts` | Contrat de données partagé client/serveur et table `ACCES` |
| `lib/client/api.ts`, `lib/client/stores.ts`, `lib/*-store.ts` | Appels HTTP et hooks de données |
| `lib/server/db.ts`, `seed.ts` | Schéma SQLite, migrations, seed et amorçage production |
| `lib/server/http.ts` | Routeur, sessions, rôles, validation |
| `lib/server/domain.ts` | Statuts, attribution, notifications, soldes, registre |
| `lib/server/routes/*.ts` | Routes API |
| `lib/server/providers.ts` | Paiement, messagerie, OCR (simulation) |
| `app/api/[...path]/route.ts` | Point d'entrée API |
| `proxy.ts` | Redirection des visiteurs non connectés |
| `components/mobile-frame.tsx`, `components/dcou-shell.tsx` | Coquilles étudiant et admin |
| `components/three/*` | Campus 3D et chambre 3D |
| `scripts/e2e-api.mjs` | Parcours API de bout en bout |

---

## 6. Comptes de démonstration

Mot de passe commun : `DCOU_DEMO_PASSWORD` (`dcou2025` par défaut hors production).

| Rôle | Identifiant |
|---|---|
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

### Qui voit quoi
La table `ACCES` de `lib/types.ts` est la source unique, appliquée par l'API et la navigation.

| Rôle | Rubriques |
|---|---|
| Administrateur | Tout, dont paramètres, équipe et audit |
| Gestionnaire | Dossiers, renouvellements, chambres, infrastructures, notifications, activités, archives |
| Agent comptable | Paiements, archives « Paiement », vérification de reçu |
| Commission | Commission, dossiers transmis en lecture, archives « Attribution » et « Procès-verbal » |
| Concierge | Son bâtiment uniquement : chambres/résidents en lecture, pannes, messages aux résidents, activités, vérification de reçu |
| Étudiant | Son dossier, ses paiements, ses signalements, ses activités |
