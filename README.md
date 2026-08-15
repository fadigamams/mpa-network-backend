# MediPassAfrica — Backend Réseau médical

API Node/Express + PostgreSQL + Socket.io pour rendre réels : l'annuaire des professionnels,
la messagerie (Pro↔Pro, Médecin↔Patient), la communauté patients, les cas cliniques et le
tableau de disponibilité du sang — partagés entre plusieurs téléphones.

## 1. Tester en local (Termux)

```bash
cd mpa-backend
npm install
cp .env.example .env
# édite .env : mets une vraie DATABASE_URL (ex: Postgres local ou déjà sur Render)
npm run migrate   # crée les tables
npm start         # démarre le serveur sur http://localhost:3000
```

## 2. Déployer sur Render

1. Pousse ce dossier `mpa-backend` sur GitHub (nouveau repo, ou sous-dossier du repo existant).
2. Sur Render : **New +** → **Web Service** → connecte le repo.
   - Root directory : `mpa-backend` (si dans un sous-dossier)
   - Build command : `npm install`
   - Start command : `npm start`
3. **New +** → **PostgreSQL** → crée la base. Render te donne une `Internal Database URL`.
4. Dans les variables d'environnement du **Web Service** :
   - `DATABASE_URL` = l'URL interne de la base Postgres créée à l'étape 3
   - `JWT_SECRET` = une chaîne longue et aléatoire (ex: générée avec `openssl rand -hex 32`)
   - `CORS_ORIGIN` = `*` pour commencer, puis restreins à ton domaine plus tard
   - (astuce Render mobile déjà connue : si l'ajout un par un plante, importe-les via le format `.env`)
5. Une fois déployé, ouvre le **Shell** du service Render (ou lance en local pointé sur la même base) et exécute :
   ```bash
   npm run migrate
   ```
   Cela crée toutes les tables. À ne faire qu'une fois.
6. Vérifie que ça répond : ouvre `https://ton-service.onrender.com/health` — doit répondre `{"status":"ok"}`.

## 3. Connecter le frontend MPA

Dans `js/api-client.js` de l'app, mets à jour :
```js
var MPA_API_URL = 'https://ton-service.onrender.com';
```
Tant que cette valeur est vide, l'app continue de fonctionner en mode local (comme avant).
Dès qu'elle est renseignée, l'annuaire, la messagerie et le sang passent en mode réel,
partagé entre tous les téléphones connectés au même backend.

## 4. Résumé des routes

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Création de compte |
| POST | `/api/auth/login` | Connexion, retourne un token JWT |
| GET | `/api/auth/me` | Profil du compte connecté |
| GET | `/api/professionals?q=&specialite=` | Recherche annuaire |
| GET | `/api/conversations` | Mes conversations |
| POST | `/api/conversations/with/:userId` | Créer/récupérer une conversation |
| GET | `/api/conversations/:id/messages` | Historique des messages |
| GET/POST | `/api/posts` | Fil communauté patients |
| POST | `/api/posts/:id/report` | Signaler une publication |
| GET/POST | `/api/cases` | Cas cliniques |
| POST | `/api/cases/:id/comments` | Répondre à un cas |
| GET/POST | `/api/blood` | Disponibilité du sang |

Messagerie temps réel : connexion Socket.io sur la racine du serveur, authentifiée avec
`{ auth: { token: <JWT> } }`, événements `send_message` (émission) et `new_message` (réception).

## Sécurité — ce qui est déjà en place

- Mots de passe hachés (bcrypt), jamais stockés en clair.
- Sessions par token JWT (30 jours), vérifiées sur chaque route.
- Une conversation n'est accessible qu'à ses deux participants (vérifié côté serveur).
- Publications communauté filtrées contre les mentions de posologie/vente de médicaments.
- Journal d'audit (`audit_logs`) pour les actions sensibles (ex : validation d'un professionnel).

## À ajouter avant une vraie mise en production

- Vérification manuelle des professionnels par un vrai administrateur (l'route existe, l'interface d'administration complète reste à construire).
- Chiffrement plus poussé des données médicales sensibles au repos.
- Limitation de débit (rate limiting) sur les routes d'authentification.
- Conformité réglementaire locale (protection des données de santé en Côte d'Ivoire / CEDEAO) avant tout déploiement réel avec de vrais patients.
