# Propositions d'évolution administrative — DCOU Digital Platform

*Document de travail, 21 décembre 2026. Propositions issues de la recherche en ligne et de l'état actuel de la plateforme.*

## 1. Déjà couvert par DCOU

- Dépôt et instruction des dossiers, commission d'attribution, votes nominatifs, attribution automatique des chambres.
- Paiements, webhook signé, validation comptable, reçus signés avec QR code.
- États des lieux d'entrée/sortie signés, registre des bâtiments et chambres, maquette 3D.
- Renouvellements, activités, tickets d'infrastructure, notifications, archives, audit.
- Vie des cités : délégués de bâtiment, chefs de palier, nettoyage des week-ends, annonces.
- Équipe & accès, 2FA TOTP, limitation de débit persistante, chiffrement des fichiers, historique par campagne en lecture seule.

## 2. Propositions prioritaires

### P1 — Fort impact, faisable à court terme

> **Statut au 21 décembre 2026 : MVP livré** dans `/dcou/pilotage` (décisionnel, rapports, grand livre, clés, maintenance SLA, modèles de communication, sécurité/conservation, audit filtrable). Reste à approfondir : réconciliation Mobile Money automatique, photos d'inventaire et restitution de caution dans le grand livre, segmentation fine des communications, matrice de permissions éditable.

| Fonction | Valeur pour l'administration | Complexité |
|---|---|---|
| **Tableau de bord décisionnel** filtrable par campagne et bâtiment : occupation, recettes, créances, taux de rotation, délais de traitement | Piloter sans exporter de tableurs ; repérer les bâtiments saturés ou les impayés | Moyenne |
| **Rapports exportables** (PDF/CSV/Excel) : occupation, recettes, âge des créances, listes nominatives, PV | Réponses aux demandes de la direction et aux contrôles | Faible |
| **Grand livre par lit** : charges, échéanciers, pénalités, remboursements, caution, réconciliation Mobile Money | Réduire les erreurs de facturation et les litiges après changement de chambre | Élevée |
| **Check-in / check-out complet** : registre des clés, inventaire avec photos, dommages facturés, restitution de caution | Fermer la boucle après l'état des lieux ; preuves photo et décision financière traçable | Moyenne |
| **Maintenance avec SLA** : priorité, assignation, délai cible, historique par chambre et résident, enquête de satisfaction | Mesurer la performance du service et éviter les tickets perdus | Moyenne |
| **Centre de communication multicanale** : modèles SMS/email/in-app, segmentation (bâtiment, niveau, statut), suivi de lecture, préférences | Informer les résidents sans messages manuels répétitifs | Moyenne |
| **Sécurité et conformité** : matrice de permissions fine, séparation des tâches, audit immuable, conservation/anonymisation, journal d'accès aux données personnelles | Protéger les données des étudiants et faciliter un contrôle | Moyenne |
| **Journal d'audit filtrable** (acteur, action, date, module, dossier) avec export | Enquêter rapidement sur une modification ou un incident | Faible |

### P2 — Moyen terme

> **Statut au 21 décembre 2026 : MVP livré** dans `/dcou/p2` et `/etudiant/services` (coffre-fort documentaire signé, front desk, attente/loterie/choix, colocation, incidents, actifs, accessibilité, PWA). Reste à approfondir : matching de colocation automatique, photos d'inventaire, workflow de loterie côté étudiant et files d'attente hors ligne.

- **Gestion documentaire** : modèles de documents, e-signature, coffre-fort de pièces vérifiées et versions.
- **Front desk** : visiteurs, colis, clés, serrure, rendez-vous, sorties autorisées.
- **Liste d'attente, loterie et choix de chambre** : affectation plus équitable et plus transparente pour les étudiants.
- **Colocation / roommate matching** : demandes de cohabitation, compatibilité et groupes.
- **Incidents et vie résidentielle** : rapports d'incident, médiation, suivi bien-être, étudiants en difficulté.
- **Inventaire et actifs** : mobilier, équipements, garanties, cycle de vie et amortissement.
- **PWA mobile / hors ligne** : inspections et pointage par les concierges sur le terrain.
- **Logement inclusif / accessibilité** : besoins spécifiques, handicap, animaux d'assistance, urgences.

### P3 — Intégrations et analytique

- **Intégrations** : SIS/scolarité (matricule, inscription), SSO/LDAP, contrôle d'accès et serrures, passerelle de paiement, SMS/email, stockage objet.
- **Analytique prédictive** : risque d'impayé, demande de logement par filière, rétention, turn-over.
- **Logement d'été / conférences** : locations de courte durée, événements et facturation associée.
- **Portail guarantor / parent** : suivi des échéances et paiement pour un tiers, avec consentement.

## 3. Ordre de mise en œuvre suggéré

1. Rapports et tableau de bord décisionnel (P1, faible risque).
2. Journal d'audit filtrable + matrice de permissions (P1, sécurité).
3. Check-in/check-out complet avec photos et clés (P1, prolonge l'existant).
4. Maintenance SLA (P1).
5. Grand livre par lit et réconciliation (P1, structurant).
6. Communication multicanale (P1).
7. Liste d'attente/loterie, front desk, incidents (P2).

## 4. Sources consultées

- StarRez, *Student Housing & Resident Life Software* : https://www.starrez.com/solutions/higher-education
- RoomChoice, *Student Housing Management System Buyer's Guide* : https://www.roomchoice.com/resources/student-housing-management-system-buyers-guide/
- Rent Manager, *Student Housing Property Management Software: What to Look For* : https://www.rentmanager.com/student-housing-property-management-software-how-to-choose/
- ResLife Portal, *Platform Features* : https://www.reslifeportal.com/features/
- eRezLife, *Residence Life* : https://erezlife.com/residence-life/
- UDorm, *How it works* : https://www.udorm.ca/how-it-works
- Roompact, *Our Software* : https://www.roompact.com/our-software/
- Creatrix Campus, *Hostel Management Software for Universities* : https://www.creatrixcampus.com/blog/hostel-and-student-housing-management-software
- Clemson University, *Housing Management Software RFP* : http://media.clemson.edu/procurement/buy/Sample%20Solicitations/HousingManagementSoftware.pdf
- University of Massachusetts Lowell, *Housing Assignment and Operations Software Bid Package* : https://www.uml.edu/docs/CL17-EP-0001%20Housing%20Assignment%20and%20Operations%20Software%20Bid%20Package_tcm18-247175.pdf
