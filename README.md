# Hextech

Compagnon de bureau pour League of Legends, léger et rapide : gestion de comptes, builds, aide en sélection des champions, overlay en jeu et statut Discord.

Application Windows native (Tauri + WebView2) : un seul exécutable d'environ 6 Mo, sans installation, presque 0 % de CPU au repos.

![Onglet Comptes : rang, LP et courbe de progression de chaque compte](docs/img/comptes.webp)

Site : [jiromk.github.io/Hextech](https://jiromk.github.io/Hextech/). Une question, une idée ? Rejoins le [serveur Discord](https://discord.gg/gEDCHvSwau).

## Fonctionnalités

- **Comptes** : tous tes comptes au même endroit, rang et LP à jour, courbe de LP, fiche de chaque compte (statistiques de la saison, skins et champions possédés), connexion en un clic au client Riot (les mots de passe restent dans le Gestionnaire d'identification de Windows).
- **Profil** : statistiques de la saison et historique des parties, filtrable par file.
- **Builds** : runes, sorts et objets par champion et par poste, importables dans le client en un clic (ou automatiquement).
- **Sélection des champions** : acceptation automatique de la partie, bannissement et choix automatiques (listes par rôle, pré-sélection pour montrer ton champion à tes alliés), analyse des joueurs.
- **Overlay en jeu** : têtes des champions alliés et adverses, panneau d'analyse des 10 joueurs avec ton build, minuteurs Dragon et Baron, surbrillance des sorts à monter ; le tout piloté par raccourcis clavier.
- **Statut Discord** : champion joué (splash du skin), rang, KDA, CS et participation aux kills, avec un lien OP.GG. Chaque élément se masque dans les paramètres.
- **6 thèmes de couleur**, démarrage discret dans la barre système.
- **Mises à jour automatiques** : la nouvelle version est téléchargée en arrière-plan, vérifiée, puis installée au prochain lancement.

| Builds | Infobulles détaillées |
| :---: | :---: |
| ![Build d'un champion : runes, sorts et matchups](docs/img/builds.webp) | ![Infobulle d'un objet avec ses stats et ses passifs](docs/img/infobulle.webp) |
| **Automatisations** | **Overlay et statut Discord** |
| ![Réglages de la sélection des champions](docs/img/automatisations.webp) | ![Réglages de l'overlay en jeu et du statut Discord](docs/img/parametres.webp) |

Les comptes affichés sur ces captures sont inventés.

## Installation

Télécharge `Hextech.exe` dans la page [Releases](../../releases) et lance-le. Windows 10 ou 11 requis (WebView2 est déjà présent sur ces versions).

Au premier lancement, Windows peut afficher « Windows a protégé votre ordinateur » : clique sur « Informations complémentaires », puis « Exécuter quand même ». Pour l'overlay en jeu, League of Legends doit être en mode « Sans bordure ».

Le dossier `docs/` contient le site du projet (page statique servie par GitHub Pages).

## Compiler soi-même

Prérequis : [Rust](https://rustup.rs) (toolchain MSVC) et [Node.js](https://nodejs.org).

```powershell
npm run build      # compile en mode release et copie l'exécutable dans dist\Hextech.exe
npm start          # lance une version de développement
```

Le helper Windows embarqué (`src-tauri/resources/wincred-helper-v7.exe`) se recompile avec `tools/wincred-helper/build.ps1` (compilateur C# fourni avec Windows).

## Statut Discord

Le statut Discord marche sans réglage. Discord n'affiche que des images hébergées en ligne : l'image avec le KDA est donc envoyée à un petit serveur Cloudflare Workers (son code est dans `discord-worker/`), qui l'efface 30 minutes après le dernier envoi, donc peu après la fin de la partie.

Pour utiliser ta propre application Discord et ton propre serveur d'images :

1. Crée une application sur le [portail développeur Discord](https://discord.com/developers/applications) (son nom s'affiche après « Joue à »).
2. Lance `discord-worker\setup.ps1` : il demande l'Application ID, te connecte à Cloudflare, déploie le serveur et écrit la configuration dans `%APPDATA%\Hextech\discord.json`.

## Données

- Réglages, historique de LP : `%APPDATA%\Hextech`
- Liste des comptes : `%APPDATA%\LeagueAccounts`
- Mots de passe : Gestionnaire d'identification de Windows

Les données de jeu viennent de l'API locale du client League of Legends, de [CommunityDragon](https://communitydragon.org) et d'[OP.GG](https://op.gg).

## Licence

Code sous licence [MIT](LICENSE). Polices Cinzel et Plus Jakarta Sans sous licence SIL Open Font License.

Hextech n'est pas approuvé par Riot Games et ne reflète pas les opinions de Riot Games ni de quiconque officiellement impliqué dans la production ou la gestion des propriétés de Riot Games. Riot Games et toutes les propriétés associées sont des marques commerciales ou des marques déposées de Riot Games, Inc.
