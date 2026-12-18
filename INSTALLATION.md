# Le jeu des anneaux sur Android

Cette version est une application web installable (PWA), et non un fichier APK. Elle reprend le jeu à deux ou contre l’ordinateur et peut fonctionner hors ligne après son premier chargement.

## Adresse en ligne

Après la publication du dépôt public `jeu-des-anneaux`, GitHub Actions déploie automatiquement le site à l’adresse :

`https://zvhhwptjw9-tech.github.io/jeu-des-anneaux/`

Le premier déploiement peut prendre quelques minutes. Son état est visible dans l’onglet **Actions** du dépôt.

## Installation sur Android

1. Ouvrir l’adresse publiée ci-dessus dans Chrome sur Android.
2. Choisir **Installer l’application** dans Chrome, ou **Ajouter à l’écran d’accueil** depuis le menu.

L’adresse `localhost` sert uniquement à prévisualiser le jeu sur l’ordinateur; elle ne rend pas l’application disponible sur le téléphone. GitHub Pages fournit le HTTPS nécessaire à l’installation PWA.

## Prévisualisation sur Mac

Depuis ce dossier, lancer un serveur statique, par exemple :

```sh
ruby -run -e httpd . -p 8000
```

Puis ouvrir `http://localhost:8000` dans le navigateur.