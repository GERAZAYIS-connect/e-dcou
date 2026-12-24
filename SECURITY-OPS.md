# DCOU — contrôle d’exploitation avant mise en production

Cette liste est à appliquer par les responsables de l’hébergement et des données. Elle ne confirme la configuration d’aucun WAF, stockage distant ni service de sauvegarde.

## Périmètre et WAF

- [ ] Inventorier les domaines et les origines. Si un WAF est déployé, vérifier que les domaines publics l’utilisent et que l’origine ne permet pas de le contourner. Vérifier TLS et la provenance des en-têtes transmis au serveur.
- [ ] Établir des seuils pour la connexion/restauration de compte, la vérification publique, les téléversements et les webhooks. Commencer en observation sur un environnement autorisé, puis vérifier les flux légitimes et prévoir une procédure de retour arrière. Le WAF ne remplace ni l’autorisation des routes ni la validation des webhooks.
- [ ] Acheminer les alertes et définir le responsable d’astreinte. Exclure des journaux les cookies de session, les secrets, les documents et les corps de requête contenant des données personnelles.

## Stockage et sauvegardes

- [ ] Vérifier séparément la persistance de la base et des fichiers téléversés après redémarrage/redéploiement. Sur Vercel, `/tmp/dcou-data` est éphémère. Configurer libSQL/Turso pour la base ne rend pas les uploads locaux persistants.
- [ ] Pour la production, disposer d’un volume privé durable pour les téléversements ou achever l’intégration d’un stockage objet privé. Refuser les accès et listes publics, séparer les environnements et limiter les identifiants de service au strict nécessaire. Vérifier que les fichiers restent soumis aux droits applicatifs.
- [ ] Planifier les sauvegardes chiffrées de la base et des fichiers, avec accès distinct, fréquence et rétention définies. Tester périodiquement une restauration en environnement isolé : correspondance entre dossiers et pièces, lisibilité des fichiers et vérification des documents historiques. Consigner le dernier test, la perte maximale acceptable et le délai de reprise.

## Secrets et rétention

- [ ] Conserver les secrets de production dans un gestionnaire avec accès audité et récupération contrôlée : notamment le jeton libSQL et les secrets ou clés de paiement, de signature documentaire et de chiffrement des fichiers (noms dans `.env.example`). Sauvegarder les versions nécessaires aux données historiques ; une rotation ne doit pas rendre les pièces illisibles ni invalider les documents sans procédure prévue. Si une clé est conservée dans la base, protéger les sauvegardes qui la contiennent comme des secrets.
- [ ] Désactiver le jeu de démonstration en production. Retirer les variables d’amorçage après création du compte initial ; elles ne modifient pas un compte existant. Vérifier l’inscription à la double authentification des agents et établir la procédure de récupération hors application.
- [ ] Faire valider les durées applicables aux dossiers, pièces, paiements, journaux d’audit, exports et sauvegardes. Documenter les responsabilités, les gels de suppression, l’anonymisation et la purge des fichiers associés. Après une restauration, réappliquer les suppressions déjà validées.

## Pièces, identité et paiements

- [ ] Configurer un clamd privé via `DCOU_CLAMD_HOST` avec signatures à jour et `StreamMaxLength` d’au moins 10 Mio. Sans clamd, les contrôles de format restent actifs mais aucun antivirus n’est exécuté. Si le service configuré ne répond plus, les nouveaux fichiers sont refusés.
- [ ] Activer et tester la lecture automatique dans les paramètres si souhaité. Elle traite les JPG/PNG en français, localement et sans conserver les scans éphémères. Les suggestions ne prouvent ni l’identité ni l’inscription à l’université. Faire confirmer l’identité, l'âge et les justificatifs par les agents ou par la scolarité.
- [ ] Imprimer les portraits à 4 × 4 cm (la résolution minimale de 473 × 473 px correspond à environ 300 ppp). Le fond est estimé sur les coins supérieurs ; les agents contrôlent le visage, le cadrage, la netteté et la conformité visuelle.
- [ ] Mobile Money reste désactivé en production tant que le connecteur opérateur n’existe pas. Si une ancienne version a servi la simulation avec des dossiers réels, rapprocher les écritures concernées avec les règlements effectifs avant le déploiement.

## Vérification après déploiement

- [ ] Sur votre environnement de recette, vérifier les en-têtes de sécurité et tester le parcours caméra en HTTPS. Après mise à jour du service worker, confirmer que `dcou-v1` a disparu et qu’aucune réponse de navigation ou d’API ne figure dans son nouveau cache. Hors connexion, la page de secours ne doit afficher aucune donnée de dossier ou de session.
- [ ] Traiter les alertes de dépendances en revue de changement : valider la version corrigée, mettre à jour le lockfile dans une PR dédiée et relancer les contrôles. Distinguer une indisponibilité du registre d’un résultat sans alerte.
