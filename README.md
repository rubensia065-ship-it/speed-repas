# Speed Repas

Site de commande et de livraison de repas pour Ouagadougou : accueil éditorial, carte filtrable, panier, commande en ligne, suivi de commande et espace d'administration complet.

Le projet est une application **Next.js 16 (App Router)** avec **React 19**, **Tailwind CSS 4**, **TypeScript**, **Supabase** (base, auth, stockage) et un mode local JSON pour développer sans base de données.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Mode local](#mode-local)
- [Passer en production avec Supabase](#passer-en-production-avec-supabase)
- [Variables d'environnement](#variables-denvironnement)
- [Espace d'administration](#espace-dadministration)
- [Contenu et données](#contenu-et-données)
- [Scripts](#scripts)
- [Tests](#tests)
- [Déploiement Vercel](#déploiement-vercel)
- [Sécurité](#sécurité)
- [Structure du projet](#structure-du-projet)

---

## Fonctionnalités

**Côté client**

- Accueil premium : logo, message de bienvenue, cloche de notifications, panier avec compteur, recherche, carrousel de promotions avec indicateurs, catégories visuelles, grille de produits, bannière d'offre et navigation mobile fixe.
- Carte `/menu` : filtre par catégorie, recherche par nom, tri par prix, produits disponibles uniquement.
- Fiche produit `/menu/[slug]` : description, prix FCFA, note et avis lorsqu'ils existent, options et suppléments, quantité, produits associés.
- Panier latéral : quantités +/−, suppression, sous-total, frais de livraison, total, persistance locale.
- Commande `/commande` : livraison ou retrait, coordonnées, quartier et frais, adresse, indications, récapitulatif complet.
- Géolocalisation facultative : bouton « Partager ma position », carte interactive OpenStreetMap, marqueur déplaçable, confirmation de la position, saisie manuelle toujours possible.
- Suivi `/commande/[token]` : numéro de commande, statut en temps réel, chronologie, détails et lien privé.
- Historique `/commandes`, page offres `/offres`, profil local `/profil`.
- Pages légales, 404 personnalisée, sitemap, robots.txt, métadonnées et données structurées JSON-LD.

**Côté administration**

- Connexion protégée (Supabase Auth + rôle admin, ou mot de passe local).
- Tableau de bord : chiffre d'affaires, commandes, panier moyen, produits les plus vendus.
- Produits : création, modification, publication, mise en avant, upload d'image, notes/avis, options et suppléments.
- Catégories : création, modification, ordre, visuel, visibilité.
- Bannières : carrousel d'accueil et bannière d'offre, ambiance, bouton, image, ordre.
- Commandes : filtres (dont « À transmettre » et « Transmises »), recherche, détail, changement de statut, détection des nouvelles commandes (polling + notification).
- Gestion des livreurs : ajout, modification, activation/désactivation, suppression ; prénom, nom, numéro WhatsApp avec indicatif pays et pièce d'identité (type, numéro, notes).
- Transmission WhatsApp : dès qu'une commande est « En livraison », l'admin choisit un livreur actif puis « Envoyer au livreur sur WhatsApp ». La commande est associée au livreur et marquée « Transmise » avec la date ; le message prérempli, aéré et structuré en sections (client, adresse, détail, total, confirmation, séparateurs), contient le numéro de commande, le client, son téléphone, les produits et quantités, le total, les instructions, l'adresse et un lien Google Maps vers la position GPS. Si le client n'a pas partagé sa position, le message l'indique.
- Confirmation de livraison par le livreur : le message contient aussi un lien personnel « CONFIRMER LA LIVRAISON ». Sans compte, sur mobile, le livreur consulte le résumé de sa course puis appuie sur « Confirmer que la livraison est effectuée ». Le statut passe alors à « Livrée », la date et l'heure sont enregistrées et l'admin identifie le livreur.
- Notifications administrateur : à chaque confirmation, une notification « Livraison effectuée avec succès ! » affiche le numéro de commande, le client, le livreur, le montant et l'heure. Elle est diffusée en temps réel (Supabase Realtime), persistée dans `admin_notifications` et consultable dans l'historique de la cloche, même en cas d'absence. Les commandes livrées portent un indicateur vert distinctif.
- Réglages : coordonnées, frais de livraison, seuil de livraison offerte, zones et quartiers.

**Statuts de commande** : `pending` → `accepted` → `preparing` → `ready` (Prête) → `delivering` → `delivered`, plus `cancelled`.

**Confidentialité des livreurs** : les données d'identité sont stockées dans la table `drivers`, lisible uniquement par les administrateurs (RLS). Elles ne sont jamais exposées par le suivi public, l'API client, l'historique, la page de confirmation ou les messages WhatsApp. La transmission se fait par simple ouverture de WhatsApp (`wa.me`) : aucun message n'est envoyé automatiquement par le serveur.

**Sécurité du lien de confirmation** : jeton UUID aléatoire propre à chaque commande (non dérivé du lien de suivi), lien valable 24 h, accessible sans compte mais limité à cette seule commande. La page en GET ne confirme jamais rien : seule la soumission du bouton (POST) déclenche une mise à jour atomique, uniquement si la commande est « En livraison », non expirée et non déjà confirmée. Une seconde confirmation est refusée et le lien devient inactif après la livraison.

**Notifications administrateur** : la table `admin_notifications` est protégée par RLS (lecture et marquage « lu » réservés aux administrateurs). Elle est ajoutée à la publication `supabase_realtime` : le tableau de bord reçoit les nouvelles confirmations sans rechargement. En mode local, l'interface interroge l'API toutes les 6 secondes. La notification est créée dans la même transaction que le passage au statut « Livrée », donc jamais perdue.

---

## Stack technique

| Élément | Choix |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Turbopack) |
| UI | React 19, Tailwind CSS 4, lucide-react |
| Langage | TypeScript |
| Validation | Zod |
| Base / Auth / Storage | Supabase (`@supabase/ssr`) |
| Polices | Bricolage Grotesque + Manrope via `next/font` |
| Tests de bout en bout | Playwright (script autonome) |

---

## Démarrage rapide

Prérequis : **Node.js 20+** et npm.

```bash
npm install
cp .env.example .env.local   # Windows : copy .env.example .env.local
npm run dev
```

Ouvrir <http://localhost:3000>.

Sans clés Supabase, l'application démarre automatiquement en **mode local** (voir ci-dessous).

Accès administrateur local : <http://localhost:3000/admin>

- mot de passe par défaut : `SpeedRepas!2026`
- à remplacer via `ADMIN_PASSWORD` avant tout partage du site.

---

## Mode local

Le mode local stocke toutes les données dans `.data/speed-repas.json` et les images uploadées dans `public/uploads`.

- Activé quand `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` sont absents **et** que `ALLOW_LOCAL_MODE=true` (ou `NODE_ENV=development`).
- La base est initialisée avec un catalogue de démonstration clairement modifiable.
- Le cookie de session admin est signé avec `AUTH_SECRET`.
- Pour repartir de zéro : `npm run data:reset` puis redémarrer.

> Le mode local est prévu pour le développement et les démonstrations. En production réelle, utilisez Supabase.

---

## Passer en production avec Supabase

1. **Créer un projet** sur <https://supabase.com>.
2. **Initialiser la base en une seule fois** : dans *SQL Editor → New query*, collez tout le contenu de `supabase/setup.sql` puis cliquez sur **Run**. Ce fichier regroupe, dans l'ordre, les 5 migrations et le seed. Exécutez-le une seule fois sur une base vide.

   > Sans cette étape, les pages publiques s'affichent avec un catalogue vide et les journaux Supabase renvoient `PGRST205: Could not find the table 'public.categories' in the schema cache`. Vous pouvez vérifier que les tables existent dans *Table Editor*.

   Le détail des migrations reste disponible dans `supabase/migrations/` si vous préférez les exécuter une par une :
   - `202612130001_initial_schema.sql` : tables (`categories`, `products`, options, `promotions`, `delivery_zones`, `store_settings`, `orders`, `order_items`, `order_events`, `profiles`), fonctions (`place_order`, `get_order_by_token`, `admin_update_order_status`, `is_admin`), politiques RLS, bucket `product-images`, realtime sur les commandes ;
   - `202612130002_order_location.sql` : localisation GPS des commandes ;
   - `202612140001_drivers_and_dispatch.sql` : statut `ready`, table `drivers` (accès admin uniquement), colonnes `driver_id`, `driver_name` et `dispatched_at` sur `orders` ;
   - `202612140002_delivery_confirmation.sql` : jeton de confirmation (`delivery_confirmation_token`), échéance (`delivery_confirmation_expires_at`), date de confirmation (`delivery_confirmed_at`) et RPC `get_delivery_confirmation` / `confirm_delivery` (exécutables sans compte, limitées au jeton) ;
   - `202612140003_admin_notifications.sql` : table `admin_notifications` (RLS admin, historique des livraisons confirmées), ajout à `supabase_realtime` et mise à jour de `confirm_delivery` pour créer la notification dans la même transaction.
3. **Le seed est inclus dans `setup.sql`** (`supabase/seed.sql`) : catégories de base, bannières éditoriales, zones de livraison et réglages par défaut. Aucun produit inventé n'est inséré : ajoutez les vrais plats depuis l'admin.
4. **Créer l'administrateur** :
   - dans *Authentication → Users*, créez un utilisateur e-mail + mot de passe ;
   - copiez son UUID puis exécutez :

     ```sql
     update public.profiles
     set role = 'admin', full_name = 'Administrateur'
     where id = '<UUID_UTILISATEUR>';
     ```

   - le profil est créé automatiquement par le trigger `handle_new_user` avec le rôle `customer`.
5. **Renseigner `.env.local`** (ou les variables Vercel) avec l'URL et la clé anon du projet, puis redémarrer.
6. Vérifier que le bucket `product-images` est public (créé par la migration) et que les images s'uploadent depuis l'admin.

---

## Variables d'environnement

| Variable | Rôle |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase. Vide = mode local. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé publique anon Supabase. |
| `ALLOW_LOCAL_MODE` | `true` autorise le stockage JSON même en build de production (démo uniquement). |
| `ADMIN_PASSWORD` | Mot de passe de l'admin **local**. |
| `AUTH_SECRET` | Secret HMAC du cookie admin local (32+ caractères). |
| `NEXT_PUBLIC_SITE_URL` | URL publique du site (SEO, sitemap, liens). Elle sert aussi de base au lien de confirmation envoyé au livreur : renseignez l'URL HTTPS de production (sans slash final). À défaut sur Vercel, le domaine de production du projet (`VERCEL_PROJECT_PRODUCTION_URL`) est utilisé automatiquement. |
| `ORDER_NOTIFICATION_EMAIL` | (Optionnel) destinataire des notifications de commande. |
| `RESEND_API_KEY` | (Optionnel) clé Resend pour les e-mails de nouvelle commande. |
| `ORDER_NOTIFICATION_FROM` | (Optionnel) expéditeur des e-mails. |
| `ORDER_NOTIFICATION_WEBHOOK_URL` | (Optionnel) webhook appelé à chaque nouvelle commande. |

---

## Espace d'administration

- `/admin/login` — connexion.
- `/admin` — tableau de bord.
- `/admin/commandes` — suivi et mise à jour des statuts, rafraîchissement automatique toutes les 15 s, sélection du livreur et envoi WhatsApp lorsque la commande est en livraison. Les livraisons confirmées affichent le livreur et la date/heure de confirmation.
- `/admin/livreurs` — gestion des livreurs (ajout, modification, activation, suppression).
- `/admin/produits` — catalogue, options, disponibilité, mise en avant.
- `/admin/categories` — structure de la carte.
- `/admin/promotions` — carrousel et bannière d'offre.
- `/admin/reglages` — coordonnées, frais et zones de livraison.

Toutes les actions serveur vérifient la session admin. En mode Supabase, les RLS empêchent toute écriture sans rôle `admin`.

---

## Contenu et données

- Les prix, produits, notes et avis de démonstration sont **fictifs** et servent uniquement au développement. Remplacez-les par les informations réelles du restaurant.
- Les **frais de livraison** et les **quartiers** du fichier `seed.sql` sont des exemples : validez les tarifs réels avant publication.
- Les bannières utilisent un copy éditorial, sans promotions ni réductions inventées. Modifiez-les depuis `/admin/promotions`.
- Les photographies locales de `public/images/food` sont illustratives. Utilisez vos propres visuels (droits vérifiés) via l'upload admin.
- La carte de géolocalisation utilise les tuiles publiques **OpenStreetMap** (Leaflet). Pour un trafic important, prévoyez un fournisseur de tuiles dédié conformément à la politique d'utilisation d'OSM.
- Les totaux de commande sont **recalculés côté serveur** à partir des prix en base : un client ne peut pas imposer un prix.

---

## Scripts

```bash
npm run dev        # développement
npm run build      # build de production
npm start          # serveur de production
npm run lint       # ESLint
npm run test:e2e   # tests Playwright (serveur déjà démarré sur le port 3100)
npm run data:reset # supprime la base locale .data
```

---

## Tests

Le script `scripts/e2e.mjs` couvre le parcours complet dans un navigateur Chromium :

- accueil desktop/mobile, recherche, filtres et tri du menu ;
- fiche produit, options, panier et quantités ;
- commande en livraison et en retrait, confirmation, suivi, historique et API ;
- géolocalisation facultative : carte, confirmation, enregistrement des coordonnées et lien livreur dans l'admin ;
- connexion admin, mise à jour de statut (y compris « Prête »), visibilité côté client ;
- gestion des livreurs : création, modification, activation/désactivation, suppression, pièce d'identité masquée ;
- transmission WhatsApp : association du livreur, lien `wa.me`, contenu complet du message et lien Google Maps, marqueur « Transmise », absence de données livreur dans le suivi public ;
- espace livreur : lien secret, résumé de la course, ouverture sans confirmation automatique, confirmation par clic, statut « Livrée », date enregistrée, tableau admin actualisé, double confirmation et jeton inconnu refusés ;
- notifications administrateur : affichage en temps réel, contenu complet, persistance dans l'historique, marquage comme lu ;
- CRUD produit, catégorie et bannière, persistance des réglages ;
- navigation mobile, pages légales, 404, robots.txt et sitemap ;
- absence d'erreurs console.

```bash
npm run build
# terminal 1
$env:PORT=3100; npm start        # PowerShell
# terminal 2
npm run test:e2e
```

Les captures et le rapport JSON sont écrits dans `.artifacts/`.

Playwright nécessite Chromium : `npx playwright install chromium`.

---

## Déploiement Vercel

1. Pousser le projet dans un dépôt Git.
2. Importer le dépôt sur <https://vercel.com/new>.
3. Ajouter les variables d'environnement Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `AUTH_SECRET`).
4. Ne pas définir `ALLOW_LOCAL_MODE=true` en production.
5. Déployer. Vercel détecte Next.js automatiquement.
6. Après le premier déploiement, vérifier :
   - la connexion admin avec l'utilisateur Supabase promu `admin` ;
   - l'upload d'image dans le bucket `product-images` ;
   - la réception des nouvelles commandes dans `/admin/commandes`.

> Le stockage JSON local n'est pas persistant sur Vercel : Supabase est obligatoire pour un déploiement réel.

---

## Sécurité

- RLS activé sur toutes les tables ; lecture publique limitée au catalogue et aux paramètres.
- Aucune lecture publique des commandes : le suivi se fait uniquement par un jeton privé (UUID).
- La position GPS est **facultative** : elle n'est demandée qu'après un clic explicite, n'est enregistrée qu'après confirmation du client, et l'adresse écrite reste obligatoire. Les coordonnées ne sont jamais exposées dans les réponses publiques de suivi.
- En production, la géolocalisation du navigateur nécessite un contexte sécurisé (**HTTPS**). C'est automatique sur Vercel ; sur `localhost`, les navigateurs l'autorisent aussi.
- Les numéros de téléphone sont masqués dans les réponses publiques de suivi.
- Les prix, frais et totaux sont recalculés côté serveur (fonction `place_order` ou code local).
- Limitation de débit sur la création de commande (`/api/orders`).
- Routes admin protégées côté serveur et exclues de l'indexation (`robots.txt`, métadonnées `noindex`).
- Cookies admin locaux `httpOnly`, `sameSite=lax`, signés en HMAC.

---

## Structure du projet

```text
src/
  app/
    (site)/            # pages publiques (accueil, menu, commande, profil…)
    admin/             # connexion + espace protégé
    api/               # commandes, suivi, upload, admin
    sitemap.ts, robots.ts, not-found.tsx
  components/
    admin/             # formulaires et gestion admin
    cart/ checkout/ header/ home/ layout/ menu/ nav/ orders/ profile/
  lib/
    data/              # dépôts catalogue, commandes, admin
    local/             # base JSON et seed de démonstration
    supabase/          # clients navigateur/serveur
    auth.ts, env.ts, types.ts, validation/
supabase/
  migrations/          # schéma, RPC, RLS, stockage
  seed.sql             # catégories, bannières, zones, réglages
scripts/e2e.mjs        # parcours de test Playwright
public/images/food/    # visuels de démonstration
```

---

## Licence et marque

Le nom, le logo et l'identité « Speed Repas » sont propres à ce projet. Les principes de composition de grandes enseignes ont pu inspirer la mise en page, mais aucun logo, texte ou élément d'identité d'une marque existante n'est reproduit.
