# Mémoire du projet — Soirée d’intégration AEEMT-FSS 2026–2027

> Fichier de reprise du projet. Le lire au début de chaque nouvelle conversation, puis le mettre à jour après chaque action significative : décision, ajout de code, changement de données, test, déploiement ou difficulté rencontrée. Distinguer les faits confirmés des propositions et des points à préciser. Ne jamais y inscrire de secret, mot de passe, jeton ou donnée personnelle de participant.

## État actuel

- **Date de cette mise à jour :** 7 décembre 2026 (UTC).
- **Phase :** application web complète opérationnelle en local et connectée à Neon (Lakebase Postgres + Managed Better Auth en `eu-central-1`, branche `production`).
- **Réalisé :**
  - Configuration Neon dans `.env` (non versionné) et `.env.example` documenté sans secrets.
  - Application Next.js 16.5 (App Router) + TypeScript + `pg` + `@neon/auth` + `pdf-lib` + `qrcode` + `html5-qrcode`.
  - Schéma SQL versionné (`migrations/001_init.sql`) appliqué sur `neondb` (9 tables applicatives + 6 catégories de passes officielles + paramètres officiels des affiches).
  - Vitrine publique (`/`) fidèle au design Profusion validé, full responsive, connectée à Neon, avec sélection interactive des 6 passes et lien WhatsApp `+228 93 80 29 28` + Infos line `78 15 72 10`.
  - Authentification Neon Managed Better Auth sous une URL secrète non devinable configurée par `ADMIN_PORTAL_SLUG` (`/p/<slug>`, `/p/<slug>/controle`, `/p/<slug>/connexion`, `/p/<slug>/inscription`, balise `noindex/nofollow`), avec vérification en temps constant. Les routes prévisibles (`/admin`, `/controle`, `/auth/*`) retournent 404 et aucun lien admin n’apparaît sur la page publique. Séparation des rôles `organisateur` / `controle` et bootstrap sécurisé du premier organisateur.
  - Espace admin (`/p/<slug>`) et vue mobile dédiée (`/p/<slug>/controle`) : émission de tickets avec confirmation manuelle obligatoire du paiement, détection des doublons, génération PDF + QR code à la demande (`/api/tickets/[id]/pdf`), contrôle atomique anti double entrée (`FOR UPDATE`), gestion des sorties/retours et compteur en salle temps réel, finances (calcul automatique des billets sans double comptage, autres revenus, dépenses, annulations traçables, export CSV), paramètres événement et invitations d'équipe.
  - Vérifications effectuées : `npm run typecheck`, `npm run build`, `npm run db:migrate`, `npm run db:check`, `node scripts/verify-core.mjs` (concurrence atomique + PDF/QR) et tests navigateur bureau (1280 px) + mobile (390 px, zéro débordement horizontal) + redirection auth sur `/admin`.
- **Non réalisé :** création du premier compte organisateur par le porteur sur `/auth/sign-up` (test de bout en bout avec vrai compte) ; déploiement en production (hébergeur et nom de domaine à choisir, ajout du domaine de prod dans Neon Auth Trusted Domains).
- **Répertoire de travail :** `G:\zen\projets\si`.

## Intention et périmètre

Construire une application web légère pour les organisateurs de la soirée d’intégration **AEEMT-FSS 2026–2027**. Elle comprend une partie publique présentant l’événement et une partie réservée à l’administration. Le cœur du produit est l’émission et le contrôle des tickets, avec un paiement traité manuellement via WhatsApp.

Le site doit rester court, épuré, organique, professionnel et lisible. Éviter une accumulation de pages, de couleurs et d’effets visuels génériques. Le ticket PDF doit être attrayant, professionnel et cohérent avec l’identité de l’événement. Un template visuel pourra être fourni ultérieurement à la racine ; l’examiner avant de figer l’interface ou le choix technique.

## Texte et ton fournis par le porteur du projet

Message de lancement : « LE GRAND RENDEZ-VOUS APPROCHE ! » La soirée est annoncée sous le signe de la convivialité, du partage et de la rencontre : faire connaissance, retrouver ses camarades et rencontrer ses maîtres dans un autre cadre. Les passes sont disponibles. Signature : **« AEEMT-FSS : une communauté, une famille, une histoire à écrire ensemble »**.

Ce texte sert de matière éditoriale, à relire et ajuster avant publication. Ne pas inventer de date, lieu, prix, programme ou contact WhatsApp.

## Parcours attendus

### Public

1. Découvrir la soirée et les informations essentielles sur une page concise.
2. Voir les types de passes et leurs tarifs dès qu’ils seront communiqués.
3. Cliquer sur un bouton WhatsApp ouvrant une conversation préremplie avec le contact désigné pour réserver/payer.
4. Envoyer le paiement selon les instructions communiquées par ce contact. Le site **n’encaisse pas** et ne valide pas automatiquement le paiement.
5. Recevoir son ticket PDF de la part de l’organisateur après confirmation manuelle du paiement.

### Administration : émission

1. Se connecter à un espace protégé.
2. Saisir les informations nécessaires du participant et choisir le pass ou le montant réellement reçu.
3. Confirmer que le paiement a été vérifié avant d’émettre le ticket.
4. Générer un ticket unique avec PDF, code lisible et QR code ; télécharger le PDF pour l’envoyer au participant via le canal choisi par l’organisateur.
5. Consulter et rechercher la liste des inscrits ; suivre les tickets émis, utilisés, annulés et les montants confirmés.

### Administration : entrée le jour J

1. Se connecter depuis un appareil adapté.
2. Lire le QR code **ou** saisir le code du ticket ; l’un de ces moyens suffit, selon la faisabilité et l’ergonomie retenues. Le QR peut mener à une page de contrôle réservée aux admins ou contenir un identifiant opaque.
3. Voir clairement le nom, le pass, le statut et le résultat du contrôle.
4. Valider l’entrée une seule fois. Un second contrôle doit afficher « déjà utilisé » avec l’heure du premier passage. Les tickets annulés ou inconnus doivent être refusés.
5. Enregistrer les sorties et les éventuels retours selon une règle à préciser avec les organisateurs ; afficher à tout instant combien de personnes se trouvent dans la salle. Garder l’historique horodaté de chaque mouvement au lieu de remplacer seulement un statut.

### Administration : finances de l’événement

1. Suivre les revenus confirmés provenant des passes et, si besoin, d’autres sources identifiées.
2. Enregistrer les dépenses avec catégorie, montant, devise, date, description et auteur de saisie ; pièce justificative éventuelle à préciser.
3. Afficher les totaux revenus, dépenses et solde, avec ventilation simple, sans surcharger l’interface.
4. Prévoir des corrections traçables ou des écritures d’annulation afin de ne pas perdre l’historique financier.

## Règles métier et sécurité à prévoir

- Un ticket possède un identifiant interne, un code public unique difficile à deviner, un participant, un type de pass, un montant et une devise, une date d’émission et un statut (`émis`, `utilisé`, `annulé`).
- Le QR code ne doit pas exposer les données personnelles ni servir de preuve de paiement autonome : seule la base de données fait foi.
- La validation à l’entrée doit être atomique côté serveur afin que deux contrôles simultanés ne puissent utiliser le même ticket deux fois.
- L’émission, l’annulation et le contrôle sont des actions administrateur authentifiées. Prévoir une trace minimale : qui a émis/validé/annulé, quand et, si utile, pourquoi.
- Ne pas présenter un paiement comme confirmé sans vérification humaine. Éviter d’enregistrer des preuves de paiement ou des informations superflues.
- Les PDF peuvent être régénérés à partir des données enregistrées ; ne pas dépendre uniquement d’un fichier local sur le navigateur de l’admin.
- Prévoir un contrôle utilisable sur téléphone, avec retour visuel immédiat et saisie manuelle de secours si la caméra n’est pas disponible.
- Les montants et statistiques doivent provenir des tickets réellement émis après paiement confirmé ; distinguer les tickets annulés et les entrées validées.

## Structure fonctionnelle visée

Peu de vues :

1. **Accueil public** : identité de l’événement, informations pratiques, passes, appel à réserver sur WhatsApp.
2. **Connexion admin**.
3. **Espace admin** : tableau de bord compact, liste/recherche des tickets, formulaire d’émission et contrôle à l’entrée ; onglets ou sections internes si cela évite de multiplier les pages.
4. **Ticket PDF** : document généré, pas une page publique distincte.

Ne créer d’autres vues que si elles répondent à un besoin concret identifié pendant la réalisation.

## Données envisagées — proposition, non encore implémentée

- `admins` : compte, rôle éventuel (`organisateur`, `contrôle`), mot de passe haché ou fournisseur d’identité retenu.
- `pass_types` : libellé, tarif, devise, disponibilité éventuelle.
- `tickets` : ID, code public unique, nom du participant, contact facultatif si nécessaire à l’envoi, pass, montant confirmé, devise, statut, date d’émission, date d’entrée, émetteur, contrôleur.
- `ticket_events` : journal de l’émission, de l’annulation et du contrôle, utile pour résoudre les incidents.
- `attendance_events` : entrée, sortie, retour éventuel, ticket, horodatage et agent ; permet de calculer la présence actuelle et l’historique.
- `finance_entries` : revenus hors ticket et dépenses, catégories, montant/devise, date, auteur et correction éventuelle. Les revenus issus des tickets doivent être calculés sans double comptage.
- `event_settings` : titre, dates, lieu, description, numéro WhatsApp, informations affichées sur le ticket.

La structure exacte sera choisie avec la pile technique et les besoins réels. La liste des participants doit être accessible uniquement aux admins.

## Référence visuelle proposée : Profusion

- **Démo fournie par le porteur du projet :** <https://preview.themewagon.com/Profusion/>.
- **Fiche du distributeur :** <https://themewagon.com/themes/profusion/>. Elle décrit un template gratuit Bootstrap 4, HTML/CSS/JS, avec plusieurs pages, images, plugins et fichiers JavaScript.
- **Fiche de l’auteur :** <https://html.design/download/dance-learning-class-website-template/>. Elle annonce une licence Creative Commons 3.0, utilisable dans un projet personnel ou commercial **avec attribution**. Vérifier le fichier de licence inclus dans l’archive avant intégration ; garder les crédits requis.
- **Inspection de la démo le 2026-12-06 :** grand visuel d’accueil avec danseuse, typographie noire très forte, fond blanc, accents corail/orange ; sections cours, présentation, prix, témoignages, contact et carte. Le modèle est destiné à des cours de danse et ne contient pas le métier de billetterie. Pour AEEMT-FSS, conserver une direction graphique choisie, remplacer textes et visuels, simplifier les sections et créer l’admin et les tickets séparément.
- **Accès au code :** le téléchargement officiel depuis le site de l’auteur ne s’était pas retrouvé dans le dossier lors de la première recherche. Le porteur a ensuite ajouté `profusion/` à la racine ; les fichiers HTML, CSS, JS et images ont été inspectés. Aucun fichier de licence n’a été trouvé dans ce dossier ; conserver l’attribution indiquée par la fiche de l’auteur.
- **Fidélité visuelle :** la version publique peut être très proche du template à dimensions et contenus comparables en partant de ses sources. Une égalité « pixel près » sur tous navigateurs et écrans ne peut pas être garantie. L’admin et le PDF seront des créations adaptées à cette identité, car le template ne les fournit pas.

## Technique et organisation

- **Pile actuelle :** maquette publique statique basée sur les sources Profusion (HTML/CSS/JS et Bootstrap présent dans le dossier). Le backend n’est pas encore choisi. **Neon Postgres est prévu par le porteur du projet**, mais la base et les paramètres de connexion ne sont pas encore transmis.
- **Architecture cible :** interface publique et admin responsive ; serveur pour l’authentification, les tickets, la génération PDF et la validation atomique ; base persistante partagée entre les admins. Une solution purement statique ou basée seulement sur le stockage du navigateur ne suffit pas pour le contrôle à l’entrée.
- **Template :** dossier `profusion/` reçu du porteur du projet ; `profusion/index-original.html` est une copie de la page d’origine avant adaptation. `profusion/index.html` réutilise les CSS du template puis applique `profusion/css/aeemt.css`. `profusion/js/aeemt.js` gère le menu mobile, le bouton WhatsApp provisoire et une légère perspective du ticket. Les autres pages Profusion d’origine restent inutilisées pour la maquette. Conserver les crédits de l’auteur/distributeur jusqu’à vérification complète de la licence incluse ou applicable.
- **Images de maquette :** `assets/hero-groupe.png` (détourage transparent, trois jeunes adultes), `assets/communaute.png` (rencontre en journée), `assets/soiree-jeunes.png` (soirée, étudiants autour de 20 ans). Générées avec l’outil imagegen intégré ; elles sont des illustrations de démonstration, pas des photos de l’événement réel. Un premier visuel de soirée avec personnes plus âgées a été écarté et retiré du projet après la précision du porteur.
- **Informations officielles confirmées (affiches du 2026-12-07) :**
  - **Date & heure :** Dimanche 27 décembre 2026 à 14h00.
  - **Lieu :** Maison du bien-être, Djidjolé (Togo).
  - **Contact WhatsApp principal :** `+228 93 80 29 28` (`22893802928`). **Second contact (Infos line) :** `78 15 72 10`.
  - **Catégories de passes et tarifs :** Licence (5 000 FCFA), Master (7 000 FCFA), Doctorat (9 000 FCFA), Interne / Docteur (10 000 FCFA), Invités externes (10 000 FCFA), Couple marié (19 000 FCFA).
  - **Consigne design :** rester strictement fidèle à la direction graphique validée (`profusion/index.html` + `aeemt.css`), full responsive (desktop, tablette, mobile 390 px / 320 px).
- **Dépôt GitHub prévu :** <https://github.com/Profzen/si>, public, branche par défaut `main`, vide au moment de sa consultation le 2026-12-06. Ce dossier local n’était pas encore un dépôt Git au début du travail ; vérifier son état avant toute synchronisation. **Ne jamais pousser `.env` ni des secrets Neon vers ce dépôt public.**
- **Fichiers d’environnement :** `.gitignore` exclut `.env` et `.env.*`, sauf `.env.example` qui ne contient que des noms de variables sans secrets. Le vrai `.env` sera créé après réception des paramètres Neon ; ne jamais afficher sa valeur dans un journal ou une réponse.
- **Lancement de l’application complète (Next.js + Neon) :**
  - Installer les dépendances : `npm install`
  - Appliquer les migrations SQL (connexion directe `DATABASE_URL_UNPOOLED`) : `npm run db:migrate`
  - Vérifier la connexion Neon et les tables : `npm run db:check`
  - Vérifier concurrence atomique + génération PDF/QR : `node scripts/verify-core.mjs`
  - Lancer en développement : `npm run dev` (puis ouvrir `http://localhost:3000`)
  - Compiler et lancer en production locale : `npm run build` puis `npm run start`
  - Première connexion admin : ouvrir `http://localhost:3000/p/<ADMIN_PORTAL_SLUG>/inscription` (valeur de `ADMIN_PORTAL_SLUG` dans `.env`, jamais écrite dans ce fichier ni dans Git) pour créer le premier compte (attribué automatiquement au rôle `organisateur`), puis inviter les autres organisateurs ou agents `controle` depuis **Paramètres & Équipe**.
  - Déploiement Vercel : importer le dépôt GitHub `Profzen/si`, uploader les variables de `.env` dans *Project Settings → Environment Variables*, puis ajouter l’URL Vercel de production dans **Neon Console → Auth → Trusted Domains**.
- **Maquette statique d’origine :** conservée dans `profusion/` comme référence visuelle ; les 3 visuels ont été copiés dans `public/assets/`.
- **Configuration :** isoler les paramètres d’événement et WhatsApp du code de présentation ; utiliser des variables d’environnement pour les secrets. Documenter un exemple de configuration sans valeur sensible.
- **Déploiement :** hébergeur, domaine, environnement et stratégie de sauvegarde à définir avant la mise en service.
- **Documentation :** garder ce fichier comme point d’entrée de reprise et documenter les commandes exactes de lancement/test dès qu’un projet existera.

## Plan de réalisation intégrale — préparé le 2026-12-07, sans début de codage

**Décision du porteur :** garder la proposition visuelle actuelle basée sur Profusion et développer ensuite toute l'application. **Consigne immédiate :** ne pas écrire ou modifier le code tant que le porteur n'a pas demandé de commencer. Le présent plan est une préparation, non une affirmation que les fonctions existent déjà.

### Pile et architecture proposées, à confirmer au démarrage

- Conserver l'identité, les textes et les trois visuels de la maquette ; migrer proprement l'interface statique vers une application web avec rendu public et espace admin. Proposition : Next.js + TypeScript pour l'interface, les routes serveur et la génération PDF ; Neon Postgres pour les données ; authentification administrateur côté serveur, éventuellement Neon Managed Better Auth. Évaluer la migration et ses dépendances au démarrage, sans empiler un second site à côté de `profusion/`.
- Protéger toutes les mutations et lectures sensibles par sessions admin vérifiées côté serveur et contrôles de rôle. Ne jamais exposer la connexion Postgres, les secrets ni les justificatifs privés au navigateur. Prévoir rôles `organisateur` (gestion complète et finances) et `contrôle` (lecture minimale et mouvements d'entrée/sortie), avec permissions fines documentées.
- Définir migrations SQL versionnées, contraintes et index pour les codes uniques, montants entiers en FCFA, unicité des opérations, dates en UTC ; afficher l'heure locale de l'événement aux utilisateurs. Prévoir une branche Neon de développement distincte de la production, et un jeu de données fictives sans personnes réelles.
- Publier l'interface sur un hébergeur à choisir ; déployer serveur et base dans des régions proches si possible. Vérifier la compatibilité du scanner caméra en HTTPS, y compris sur smartphones modestes. Aucun hébergeur n'est choisi à ce jour.

### Stockage des fichiers : recommandation actuelle

- **Postgres est indispensable** pour admins, participants, tickets, validations, écritures financières et paramètres.
- Les trois images actuelles et les éventuels éléments graphiques fixes sont des **fichiers statiques du site**. Ils ne nécessitent ni Cloudinary ni un bucket Neon ; optimiser leurs formats/poids pour le mobile lors du développement.
- Le PDF d'un ticket peut être généré côté serveur à la demande à partir de la base. Ne pas le rendre public dans un bucket. En première approche, aucun stockage objet n'est indispensable pour les tickets ; conserver les données nécessaires à la régénération, un code unique et éventuellement une version du modèle de PDF.
- **Neon Object Storage est le premier choix si de vrais fichiers à conserver apparaissent**, notamment des justificatifs de dépenses, photos ajoutées depuis l'admin ou PDF devant être archivés. Utiliser alors un bucket privé et ne stocker dans Postgres que la clé, le type et les métadonnées ; accès autorisé via URL courte ou route serveur. L'activer plus tard si l'écran de création le permet. Région prise en charge à vérifier pour le projet retenu.
- Cloudinary serait utile si l'équipe prévoit une photothèque/vidéothèque éditable avec redimensionnement et diffusion CDN avancés ; ce besoin n'est pas établi. Éviter un second service et ses quotas pour trois images fixes et des tickets privés. Le choix peut être révisé si un besoin média réel apparaît.

### Étapes de développement et critères de fin

1. **Fondation :** inventorier les sources Profusion, vérifier l'attribution de licence, créer l'application maintenable, configuration validée, `.env.example`, gestion d'erreurs, lancement local, migrations et déploiement de prévisualisation. Ne jamais commiter `.env`. Documenter commandes, variables, versions et architecture ici.
2. **Données et accès :** schéma Neon et migrations pour événements, configuration, admins/rôles, catégories de passes, participants/tickets, mouvements, écritures financières et journal d'audit. Connexion/déconnexion, protection des routes/API, installation sécurisée du premier organisateur, tests d'accès refusé et de séparation des rôles.
3. **Vitrine publique :** adapter fidèlement la maquette approuvée, rendre dates/lieu/prix/contact configurables, bouton WhatsApp vers le numéro officiel avec message prérempli, états si les ventes sont closes, liens accessibles ; ne jamais suggérer qu'un clic vaut paiement confirmé.
4. **Émission et gestion des tickets :** formulaire compact, confirmation manuelle explicite du règlement, nom et pass/montant en FCFA, vérifications des doublons, code public aléatoire unique, statut et journal. Recherche, filtres, annulation motivée, correction traçable, réédition et téléchargement PDF. Le PDF contient identité de l'événement, participant, pass, montant, code et QR, avec lisibilité impression et mobile ; il doit être testé visuellement et par extraction/scan.
5. **Contrôle de la soirée :** vue mobile prioritaire avec scanner QR et saisie manuelle de secours, même vérification serveur pour les deux. Vérifier ticket inconnu/annulé, entrée initiale atomique, refus de double entrée, sortie, retour après sortie, journal horodaté et compteur de présence calculé. Afficher clairement les cas hors connexion ; aucune validation locale silencieuse. Tester deux scans simultanés et plusieurs téléphones.
6. **Finances et statistiques :** revenus des tickets confirmés calculés une seule fois ; autres revenus et dépenses enregistrés avec catégories, montants FCFA, date, auteur et notes ; annulations/corrections traçables. Tableau de bord lisible : tickets émis/annulés, présents, passages, recettes, dépenses, solde ; filtres et export CSV si utile. Ne pas donner au rôle de contrôle l'accès aux finances.
7. **Qualité et mise en service :** parcours complets public → WhatsApp → confirmation admin → PDF → scan → sortie/retour → statistiques, tests sur largeurs 320/390/tablette/ordinateur et sur vrais appareils si disponibles. Contrôler performances des images, clavier, accessibilité, sécurité, sauvegarde/restauration, logs sans données sensibles, HTTPS, domaine, variables de production et permissions. Faire une répétition du jour J et préparer une procédure opérateur simple.

**Définition de « 100 % » :** chaque parcours ci-dessus fonctionne avec Neon et persiste, les permissions sont vérifiées, les cas d'erreur sont traités, le PDF et le QR sont exploitables, le site est utilisable sur smartphone, et le déploiement est testable. Ne pas annoncer le projet terminé si les données officielles, les accès ou l'hébergement nécessaires manquent.

### Points à recevoir du porteur avant la mise en service

- Projet Neon créé et accès **transmis de façon sûre** (URL de connexion, sans jamais l'inscrire dans `memoire.md` ou GitHub), région choisie, décision sur Managed Better Auth/stockage.
- Date/heure/lieu, catégories et montants des passes, numéro WhatsApp officiel, logo/identité validée, mentions du ticket, nombre et rôle des admins, politique de sorties/retours, besoin de justificatifs et hébergeur/domaine.
- Pour le jour J, clarifier si une connexion Internet fiable est disponible dans la salle ; le contrôle multi-agent en temps réel a besoin du serveur. Une stratégie hors ligne serait un chantier distinct avec arbitrages de fraude et de synchronisation.

### Sources consultées pour le choix Neon / Cloudinary le 2026-12-07

- Neon Object Storage : <https://neon.com/docs/storage/overview.md> ; service S3, fichiers privés/publics, branches associées à la base. L'offre gratuite annonce 5 Go d'Object Storage par projet dans la présentation officielle : <https://neon.com/blog/neon-free-plan-1-gb-per-project> (quota à revérifier au moment de l'activation).
- Cloudinary : <https://cloudinary.com/pricing> et <https://cloudinary.com/documentation/billing_and_plans> ; offre gratuite, quotas partagés entre stockage, transformations et bande passante, CDN d'images/vidéos.
- Région Neon : la région est fixée à la création du projet et changer exige une migration : <https://neon.com/faqs>. Privilégier une région proche des utilisateurs et de l'hébergeur, selon les régions proposées par l'écran ; `eu-central-1` (Francfort) est une piste pour le Togo si disponible, à confirmer par mesure et par choix de l'hébergeur.

## Informations à obtenir

1. Template éventuel et consignes graphiques/logo officiel, couleurs et polices.
2. Date, heure, lieu et programme de la soirée.
3. Types de passes, tarifs, devise et éventuelles limites de places.
4. Numéro WhatsApp de réservation/paiement et texte souhaité du message prérempli.
5. Informations à imprimer sur le ticket (nom, catégorie, prix, lieu, heure, mentions particulières).
6. Nombre d’admins, droits souhaités et méthode d’accès à l’administration.
7. Hébergement prévu et besoin éventuel de fonctionnement en cas de connexion instable le jour J.
8. Canal d’envoi du PDF par l’organisateur ; par défaut, téléchargement puis envoi manuel sur WhatsApp.

Ces manques ne bloquent pas le cadrage. Avant de publier ou de traiter de vrais paiements, remplacer les valeurs provisoires et vérifier le parcours complet.

## Manière de travailler

- Lire ce fichier et inspecter les autres fichiers au début de toute reprise.
- Après chaque action significative, mettre à jour **État actuel** et **Journal d’avancement** dans le même travail que l’action ; ajouter les décisions et les commandes techniques dans les sections concernées. Corriger les informations devenues obsolètes plutôt que d’empiler des contradictions.
- Marquer chaque élément comme confirmé, proposé ou en attente. Ne pas transformer une suggestion technique en décision sans l’indiquer.
- Conserver les changements dans ce dossier. Examiner les fichiers du porteur du projet avant de les modifier.
- Vérifier les flux essentiels, surtout l’unicité et la validation des tickets, l’accès admin, le PDF et l’affichage mobile. Noter les tests effectués et leurs limites ici.
- Ne jamais inscrire de secrets ni de données personnelles réelles dans ce fichier, les exemples ou les journaux de test.

## Journal d’avancement

### 2026-12-06 — Cadrage initial

- Reçu la description de l’événement et des parcours public/admin.
- Confirmé que le paiement est organisé via WhatsApp et contrôlé manuellement avant l’émission du ticket.
- Confirmé le besoin d’un PDF avec QR code, d’un contrôle de ticket à l’entrée et d’un suivi des inscrits/statistiques.
- Constaté que le dossier de travail ne contient encore aucun fichier ou dépôt Git.
- Créé `memoire.md` pour servir de référence évolutive du projet.

### 2026-12-06 — Étude de Profusion

- Reçu l’URL de la démo Profusion et inspecté sa page visible.
- Vérifié les fiches de ThemeWagon et de l’auteur HTML Design : archive source annoncée comme disponible, licence avec attribution selon la fiche auteur.
- Lancement du téléchargement officiel dans le navigateur, sans archive locale accessible à ce stade ; aucun code de Profusion n’a été importé dans le projet.
- Conclu que l’apparence publique peut être reprise fidèlement à partir de l’archive officielle, mais que la billetterie, l’espace admin, les PDF et le contrôle QR nécessitent un développement propre.

### 2026-12-06 — Choix de template en discussion

- Le porteur du projet a confirmé que les sections de Profusion seront naturellement adaptées à la soirée, et a demandé d’examiner d’autres templates ThemeWagon avant de choisir.
- Sur la fiche ThemeWagon montrée en capture, le téléchargement se fait dans l’encadré de droite : saisir son e-mail, décocher si souhaité l’inscription aux nouveautés, cliquer sur « Send download link », puis récupérer l’archive depuis le courriel. L’image de gauche sert d’aperçu. L’auteur propose également un bouton « Download Now » sur sa propre fiche, suivi d’une page de téléchargement ; éviter les annonces publicitaires qui imitent un bouton de téléchargement.
- **Pistes repérées, pas encore choisies :** [Forever Lite](https://themewagon.com/themes/forever-lite/) (une page, esthétique événementielle calme, conçu initialement pour un mariage ; crédit requis selon sa fiche), [TheEvent](https://themewagon.com/themes/free-bootstrap-4-html5-event-website-template-theevent/) (une page Bootstrap 5, informations d’événement et tarifs, tonalité conférence à simplifier), [EventLandingPage](https://themewagon.com/themes/material-tailwind-event/) (une page Next.js/Tailwind, structure moderne mais pile plus lourde). Toutes sont des bases de présentation, sans logique de tickets/admin.
- **Orientation proposée :** regarder d’abord Forever Lite si l’esthétique organique et sobre prime ; TheEvent si la structure tarifs/lieu est prioritaire ; garder Profusion si l’énergie visuelle de sa page d’accueil plaît davantage. Décision visuelle finale à prendre avec le porteur du projet.

### 2026-12-06 — Recherche visuelle et 3D

- Le porteur du projet hésite entre Profusion et Forever Lite et souhaite une piste plus immersive en 3D, avec code du template téléchargeable gratuitement. Il demande aussi des images de remplacement pour la danseuse de Profusion.
- **Photos gratuites candidates pour Profusion** (à évaluer visuellement avant intégration) : [groupe de jeunes sur fond clair](https://www.pexels.com/photo/cheerful-teenager-friends-showing-gestures-at-camera-5325707/) pour détourer et placer devant le grand titre ; [amis levant les mains](https://www.pexels.com/photo/multiracial-people-with-hands-raised-6150584/) pour la convivialité ; [soirée avec confettis](https://www.pexels.com/photo/people-standing-under-falling-confetti-5192162/) comme image d’ambiance. Pexels annonce une utilisation gratuite et modifiable sans attribution obligatoire, mais éviter de suggérer que les personnes photographiées soutiennent l’AEEMT-FSS.
- **Option 3D recommandée à explorer :** garder Profusion ou une autre base sobre et intégrer [threejs-hero-starter](https://github.com/vladosskins178/threejs-hero-starter) (code téléchargeable, MIT) avec un objet 3D personnalisé : pass/ticket AEEMT-FSS en rotation douce, ou badge/lanière. Le composant prévoit une image fixe de repli et des réglages mobiles ; le modèle 3D de ticket reste à créer.
- **Template 3D complet identifié :** [VOLT Arc](https://github.com/MiddleSugar7000/volt-arc-landing-page-template) (HTML/JS, Three.js, MIT, téléchargement GitHub), mais sa démo est une moto électrique sombre et ses sections produits demanderaient une transformation importante pour une soirée. [Juicy](https://github.com/aniq-ui-pro/nextjs-3d-landing-page) est aussi libre/MIT, mais construit autour de canettes 3D et d’une pile Next.js plus lourde.
- **Autre template événement animé :** [8B Event](https://github.com/8bsite/event-website-template) (HTML, MIT, archive ZIP gratuite, animation au défilement, passes déjà présents), mais sa direction rouge/noir très chargée doit être calmée ; ce n’est pas de la 3D réelle.
- **Écartés pour cette contrainte :** les templates Framer utilisables gratuitement dans Framer ne fournissent pas nécessairement le code source téléchargeable ; un modèle de badge 3D trouvé sur GitHub limite explicitement l’usage aux événements v0 IRL et n’est donc pas retenu pour AEEMT-FSS sans licence supplémentaire.
- À cette date de recherche, aucun template ni visuel n’était encore présent dans le projet. Cette situation a changé après le dépôt de Profusion et la création des visuels (voir la suite du journal).

### 2026-12-06 — Première maquette Profusion et nouveaux besoins

- Le porteur a déposé le dossier `profusion/` à la racine. Ses fichiers HTML/CSS/JS et images ont été inspectés. La précédente mention indiquant que le template manquait est devenue obsolète.
- La page d’origine a été sauvegardée comme `profusion/index-original.html`, puis la page principale a été adaptée au contenu AEEMT-FSS.
- Créé trois visuels complémentaires pour l’accueil, l’esprit communautaire et la soirée. Tous les sujets visibles sont noirs et jeunes ; le visuel de clôture a été régénéré après la demande d’une moyenne d’âge proche de 20 ans.
- Ajouté le CSS de maquette `profusion/css/aeemt.css` avec adaptations mobiles et le JS `profusion/js/aeemt.js` pour navigation et interactions.
- Reçu le dépôt public `Profzen/si` et la préférence future pour une base Neon. Paramètres non encore transmis ; aucun `.env` contenant des secrets n’a été créé.
- Ajouté le besoin admin de suivi des entrées **et sorties**, des revenus et des dépenses, avec journal et statistiques de présence.
- **À vérifier ensuite :** rendu réel ordinateur/téléphone, liens, console, comportements de navigation ; puis recueillir le retour visuel du porteur avant de développer l’admin et les tickets.

### 2026-12-07 — Vérification responsive de la première maquette

- Démarré un serveur statique local sur le port 4173 ; la page `profusion/` retourne HTTP 200.
- Contrôlé l’accueil en vue ordinateur et à 390 px puis 320 px de largeur. Sur la première vue mobile, le titre était caché derrière les personnages ; corrigé le CSS pour placer le titre au-dessus et conserver le groupe visible en dessous.
- Vérifié les sections passes, aperçu du ticket et invitation finale en vue téléphone ; les trois images se chargent. À 390 px et 320 px, `document.documentElement.scrollWidth` reste inférieur à la largeur du viewport : pas de défilement horizontal constaté.
- Vérifié l’ouverture du menu mobile, la navigation vers `#passes` et sa fermeture après sélection.
- Le pass affiché est un **aperçu graphique** avec une perspective légère, pas encore le PDF final ni une vraie réservation. Le bouton WhatsApp attend le numéro officiel et affiche actuellement un message explicatif.
- Le rendu a été ouvert dans l’aperçu local du navigateur. Les vérifications du futur backend, de Neon, des PDF et du contrôle d’entrée restent à faire après développement.

### 2026-12-07 — Maquette approuvée et plan de développement

- Le porteur apprécie la première proposition et demande désormais une réalisation fonctionnelle complète, après enrichissement du plan dans ce fichier.
- Il demande expressément de **ne pas commencer à coder maintenant** et prépare la création du projet Neon ; ce tour s'est limité à la documentation et à la comparaison des options de stockage.
- Recommandation documentée : Postgres activé ; images fixes servies avec le site ; PDF régénérés à la demande ; Object Storage Neon activable plus tard pour de vrais fichiers privés ; Cloudinary non nécessaire au besoin actuel. Choix de région à faire avant création, car non modifiable ensuite sans migration.

### 2026-12-07 — Reprise du projet, configuration Neon et lancement du développement

- Reprise de la session avec lecture intégrale de `memoire.md`, `.env.example`, `.gitignore` et des fichiers de `profusion/`.
- Réception des paramètres Neon sur la branche `production` (région AWS `eu-central-1` / Francfort) : Lakebase Postgres (connexion poolée et directe) et Neon Managed Better Auth (Auth URL + JWKS URL).
- Création du fichier `.env` local (ignoré par Git) contenant `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` et un `NEON_AUTH_COOKIE_SECRET` généré localement. Enrichissement de `.env.example` sans aucune valeur sensible.
- Feu vert explicite du porteur pour lancer le développement complet (« enrichie bien les truc dan le env, ensuite enrichie mememoire.md et deroule »).
- Pile technique confirmée pour le développement : **Next.js (App Router) + TypeScript**, **Neon Lakebase Postgres (`pg`)**, **Neon Managed Better Auth (`@neon/auth`)**, génération PDF côté serveur (`pdf-lib` + `qrcode`), scanner QR caméra (`html5-qrcode`) avec saisie manuelle de secours.

### 2026-12-07 — Intégration des affiches officielles, réalisation intégrale et vérifications

- Réception des deux affiches officielles et confirmation des données : **Dimanche 27 décembre 2026 à 14h00**, **Maison du bien-être, Djidjolé**, WhatsApp `+228 93 80 29 28`, Infos line `78 15 72 10 / 93 80 29 28`, et les 6 passes (**Licence 5 000 F**, **Master 7 000 F**, **Doctorat 9 000 F**, **Interne / Docteur 10 000 F**, **Invités externes 10 000 F**, **Couple marié 19 000 F**).
- Migration `migrations/001_init.sql` appliquée avec succès sur `neondb` (PostgreSQL 18.7) via connexion directe.
- Développement complet de la vitrine publique (`src/app/page.tsx`, `src/components/PublicShowcase.tsx`), de l’authentification (`src/app/auth/*`, `src/proxy.ts`, `src/lib/auth/*`), des API sécurisées par rôle (`src/app/api/*`), du générateur PDF + QR (`src/lib/pdf-ticket.ts`), de l’espace admin (`src/components/AdminWorkspace.tsx`) et du scanner Jour J (`src/components/QrScannerPanel.tsx`, `/controle`).
- Tests validés :
  - `npm run typecheck` et `npm run build` : 0 erreur.
  - `node scripts/verify-core.mjs` : 6 passes confirmés en base, test de concurrence atomique (2 scans simultanés = 1 `entry_granted` + 1 `already_used`, ticket de test nettoyé ensuite), génération PDF + QR valide (`%PDF-`).
  - Vérification navigateur sur `http://localhost:3000` : bureau 1280 px (HTTP 200, 0 erreur console, 3 images chargées, sélection dynamique des passes) ; mobile 390 px (0 débordement horizontal) ; redirection de `/admin` vers `/auth/sign-in` lorsque non connecté.

### 2026-12-07 — Durcissement sécurité complet, portail secret, SEO et nettoyage GitHub

- Portail admin déplacé sous `/p/<ADMIN_PORTAL_SLUG>` (vérification en temps constant, `noindex/nofollow`, `Referrer-Policy: no-referrer`, `/admin` et `/controle` retournent 404, lien admin retiré du footer public).
- Alerte GitHub Secret Scanning (`profusion/services.html#L156`) identifiée comme une clé d'exemple Google Maps du template ThemeWagon d'origine (aucun secret Neon ni `.env` exposé) : dossier `profusion/` exclu de Git via `.gitignore` et historique Git réécrit proprement avant force-push sur `Profzen/si`.
- Durcissement sécurité appliqué :
  - `npm audit` ramené à **0 vulnérabilité** (mise à jour `zod` v4).
  - En-têtes HTTP stricts dans `next.config.ts` : `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (`camera=(self)` uniquement), `Cross-Origin-Opener-Policy`, `poweredByHeader: false`, `Cache-Control: no-store` sur `/p/*` et `/api/*`.
  - Protection CSRF/Origin (`verifySameOrigin`), rate limiting anti brute-force (`checkRateLimit` sur `/api/auth/*`, `/api/tickets`, `/api/attendance/check`), validation stricte des UUID, protection contre l'injection de formules CSV (`sanitizeCsvCell`) et politique de mot de passe fort (10 car. min., Maj + min + chiffre).
- SEO complet ajouté : Open Graph & Twitter Cards (aperçu WhatsApp/réseaux sociaux), balise canonique, `src/app/robots.ts` (excluant `/p/` et `/api/`), `src/app/sitemap.ts`, `src/app/manifest.ts` et données structurées JSON-LD `schema.org/Event` avec les 6 passes en `XOF`.
