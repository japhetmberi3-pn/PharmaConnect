# PHARMA-CONNECT — frontend Next.js

Plateforme de mise en relation entre pharmacies et clients (Congo-Brazzaville).
Ce frontend est branché sur le backend Laravel **`~/Documents/mon-backend`** (Sanctum, token Bearer).

## Même backend que ShopX, base de données à part

Un **seul serveur** `mon-backend` (127.0.0.1:8001) sert ShopX et PharmaConnect. Chaque requête
de ce site porte l'en-tête `X-App: pharmaconnect` (`src/lib/api.ts`), qui fait basculer le backend
sur la base `pharmaconnect` (`mon-backend/config/pharma.php`, `App\Support\AppContext`).

|  | ShopX | PharmaConnect |
| --- | --- | --- |
| Base MySQL | `laravel` | `pharmaconnect` |
| API | 127.0.0.1:8001 | 127.0.0.1:8001 (même serveur) |
| Front | 127.0.0.1:3000 | 127.0.0.1:3001 |
| Reverb | 8080, app ShopX | 8080, app PharmaConnect |
| Gmail expéditeur | `gmail-sender.json` | `gmail-sender-pharma.json` |

## Lancer en local

```bash
sudo /opt/lampp/lampp startmysql                 # MySQL (XAMPP, port 3307)
cd ~/Documents/pharma-connect && bash start.sh   # backend 8001 (s'il ne tourne pas) + site 3001
```

Commandes sur la base PharmaConnect :

```bash
cd ~/Documents/mon-backend
php artisan migrate --database=pharma
php artisan user:admin votre@email.com --app=pharmaconnect
```

Ne pas lancer `php artisan config:cache` dans `mon-backend`.

## Google, e-mails et messagerie

Tout passe par le backend (mêmes contrôleurs que ShopX) :

| Fonction | Front | Backend |
| --- | --- | --- |
| Connexion / inscription avec Google | bouton sur `/connexion` et `/inscription`, retour sur `/auth/google/callback` | `GET /api/auth/google` (Socialite) |
| Gmail expéditeur des e-mails | Admin → E-mails (Gmail) | `GET /api/admin/gmail`, `/api/admin/gmail/connect` |
| Suivi des e-mails (envoyés, ouverts…) | Admin → E-mails (Gmail) | `GET /api/admin/emails` |
| Messagerie | `/messages` (en-tête, fiche pharmacie « Écrire à la pharmacie ») | `/api/conversations`, `/api/conversations/{id}/messages` |

Dans `mon-backend/.env.pharma` :

```
GOOGLE_CLIENT_ID=…            (même client OAuth que ShopX)
GOOGLE_CLIENT_SECRET=…
GOOGLE_REDIRECT_URI=http://127.0.0.1:8002/api/auth/google/callback
FRONTEND_URL=http://127.0.0.1:3001
GMAIL_RETURN_PATH=/admin
GMAIL_TOKEN_FILE=gmail-sender-pharma.json
```

`GOOGLE_REDIRECT_URI` doit aussi figurer dans les « URI de redirection autorisés » du client OAuth (Google Cloud Console), et l'API Gmail doit y être activée.

## Correspondance avec le backend

| PHARMA-CONNECT | mon-backend |
| --- | --- |
| Pharmacie | `Shop` (`/shop`, `/shops`) |
| Pharmacien | utilisateur de rôle `vendeur` |
| Médicament + stock déclaré | `Product` (`name`, `description`, `price`, `stock`) |
| Demande de réservation | panier `/cart` puis `POST /orders` (une demande par pharmacie) |
| Retrait / livraison | `order_type` = `purchase` / `delivery` |
| Suivi | `status` : pending → confirmed → preparing → shipped → delivered (ou cancelled) |

## Espaces

- **Client** : recherche (`/recherche`), fiche produit et comparaison des prix, pharmacies, réservation (`/panier`), suivi (`/commandes`), avis, notifications.
- **Pharmacie** (`/pharmacie`) : création de la fiche, tableau de bord, catalogue & stocks avec alertes, gestion des demandes (confirmer / refuser / prête / remise).
- **Admin** (`/admin`) : statistiques, commandes, pharmacies, modération du catalogue (doublons), clients.

## Pas encore géré par le backend

Ces informations passent pour l'instant par les champs texte existants, ou sont à ajouter côté Laravel :

- coordonnées GPS, horaires et téléphone des pharmacies (pour l'instant dans la description de la pharmacie) ;
- envoi de l'ordonnance en fichier (pour l'instant une simple mention dans la note de commande) ;
- moyen de paiement (dans la note), paiement Mobile Money / Airtel Money ;
- validation des pharmacies par l'admin, suspension de comptes ;
- substance active, catégorie et laboratoire comme champs à part (pour l'instant dans la description, qui sert aussi à la recherche) ;
- espace livreur ;
- connexion par numéro de téléphone.
# PharmaConnect
