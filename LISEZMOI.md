# IS-OSINT89

Application Android qui regroupe, par catégorie, tous les liens de la boîte à outils
**OSINT4ALL** (https://start.me/p/L1rEYQ/osint4all) ainsi que ceux des pages start.me
qu'elle référence (The Ultimate OSINT Collection, Nixintel, FAROS, AML Toolbox…).

## Fonctions
- Bannière d'accueil et icône « IS. » INFANTINO
- Écran d'accueil en **tuiles** : une tuile par catégorie avec icône et nombre de liens
- **Collections** : OSINT4ALL + chaque page start.me liée, sélectionnables par des puces
- **Recherche globale** dans toutes les collections (nom, adresse, description, catégorie)
- **Favoris** (étoile) dans un onglet dédié
- **Liens hors service** signalés (404, 410, 5xx) et masquables dans les réglages
- À chaque lien : **ouvrir dans l'app** (navigateur intégré) ou **dans le navigateur**,
  **partager**, **copier**, ajouter aux favoris
- Thème **automatique** clair/sombre (forçable dans les réglages)
- **Hors ligne** : les liens sont téléchargés au premier lancement puis conservés ;
  bouton ⟳ pour les mettre à jour

## Installer l'APK sur un téléphone
1. Copier `IS-OSINT89.apk` sur le téléphone (câble, mail, Drive…).
2. L'ouvrir ; Android demande d'autoriser l'installation depuis cette source → Autoriser.
3. Lancer IS-OSINT89 avec Internet activé : il télécharge les liens (quelques secondes).

Android 7.0 minimum.

## Recompiler avec Android Studio
1. *File → Open* → choisir le dossier `IS-OSINT`.
2. Laisser Android Studio synchroniser Gradle (il télécharge Gradle 8.7 et le plugin Android).
3. *Build → Build Bundle(s) / APK(s) → Build APK(s)*.
   L'APK est signée avec la clé du dossier `signature/` : les mises à jour s'installent
   par-dessus la version existante sans perdre les favoris.

## Recompiler sans Android Studio (ligne de commande)
Voir `outils/compiler_apk.sh` (aapt2 + ecj + d8 + apksigner, sans Gradle).

## Signature
- La clé `signature/is-osint.jks` (alias `is-osint`) n'est **pas** dans le dépôt : la copier dans le dossier `signature/`.
- Mot de passe : variable `KS_PASS`, ou un fichier local `signature/signature.properties` contenant `motDePasse=...`.
  Ce dossier est ignoré par Git : rien ne part sur GitHub.
- **Conservez la clé** : sans elle, une nouvelle version ne pourra pas remplacer
  l'application installée (il faudrait la désinstaller, et les favoris seraient perdus).

## Structure
```
app/src/main/
  AndroidManifest.xml
  java/be/isosint/app/MainActivity.java     écran principal + pont JavaScript
  java/be/isosint/app/BrowserActivity.java  navigateur intégré
  assets/index.html, style.css, app.js      interface (HTML/CSS/JS)
  res/                                      icônes, thème, nom de l'app
```
## Personnaliser
- **Bannière d'accueil** : remplacez `app/src/main/assets/banniere.jpg` par votre photo
  (format paysage, environ 3 × 1, par ex. 1200 × 420 px). Le texte « IS-OSINT89 » s'affiche
  par-dessus sur la partie gauche : préférez une photo plutôt sombre à gauche.
- **Icône** : fichiers `app/src/main/res/mipmap-*/ic_launcher*.png` (logo source dans `design/`).
- **Couleurs** : variables `--acc` en haut de `assets/style.css`.

Pour changer la page source, modifiez `MAIN_ID` en haut de `assets/app.js`.

Les liens proviennent de pages publiques start.me (auteur d'OSINT4ALL : socmint).
IS-OSINT89 n'est pas affilié à start.me.

## Publier une nouvelle version
1. Augmenter `versionCode` et `versionName` dans `app/build.gradle`, compiler et signer avec la même clé.
2. Déposer l'APK dans `release/` et mettre à jour `version.json` (numéro, adresse, empreinte SHA-256).
3. L'application propose alors la nouvelle version ; elle refuse un fichier dont l'empreinte est différente.
