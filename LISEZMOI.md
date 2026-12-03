# Fiches de personnage D&D — application (Android + Windows)

Cette version est une **web app installable** : elle fonctionne hors ligne et s'installe comme une vraie application.
Les personnages sont enregistrés **sur chaque appareil**. Pour passer de l'un à l'autre : **Carnet → Réglages → Exporter**, puis **Importer** le fichier sur l'autre appareil.

## 1. Mettre l'application en ligne avec GitHub Pages (une seule fois, ~5 min)

1. Sur github.com, clique **New repository**. Nom : `fiches-dnd`, coche **Public**, puis **Create repository**.
2. Clique **uploading an existing file**, glisse **tous les fichiers de ce dossier** (pas le dossier lui-même), puis **Commit changes**.
3. Va dans **Settings → Pages**. Sous *Build and deployment* : Source = **Deploy from a branch**, Branch = **main** / **(root)** → **Save**.
4. Attends 1 à 2 minutes. Ton adresse : `https://TON-PSEUDO.github.io/fiches-dnd/`

## 2. Installer

- **Android** : ouvre l'adresse dans **Chrome** → menu **⋮** → **Installer l'application** (ou *Ajouter à l'écran d'accueil*).
- **Windows** : ouvre l'adresse dans **Edge** ou **Chrome** → icône d'installation à droite de la barre d'adresse (ou menu → *Applications* → *Installer ce site en tant qu'application*).
- Un bouton **Installer** apparaît aussi dans l'app quand le navigateur le permet.

## 3. Récupérer Antwan depuis la version Claude

1. Dans la fiche sur Claude : **Carnet → Réglages → Sauvegarde de tous les personnages → Exporter**. Tu obtiens `personnages-AAAA-MM-JJ.json`.
2. Dans l'application installée : **Carnet → Réglages → Importer un fichier** et choisis ce fichier.
3. Fais pareil pour chaque appareil (envoie-toi le fichier par mail, Drive, etc.).

## Mettre à jour l'application

Le code est réparti en plusieurs fichiers : `index.html`, la feuille de style `css/style.css` et les scripts du dossier `js/` (chargés dans l'ordre indiqué en bas de `index.html`, ils partagent les mêmes variables globales). Remplace les fichiers modifiés dans le dépôt GitHub (Add file → Upload files). Si tu ajoutes un fichier, ajoute-le aussi à la liste `SHELL` de `sw.js`. Pour forcer la mise à jour hors ligne, augmente le numéro de `fiches-dnd-vN` dans `sw.js`. Tes personnages ne sont pas touchés.

## Bon à savoir

- Si tu vides les données du navigateur ou désinstalles l'app, les personnages de cet appareil sont effacés : **exporte régulièrement**.
- Les modifications faites sur un appareil n'apparaissent pas automatiquement sur l'autre : exporte / importe après chaque séance.

## Sorts et licence

Le catalogue de sorts réunit la liste de Druide d’origine (`js/sorts-druide.js`) et les 339 sorts du SRD 5.2.1 en français (`js/sorts-srd.js`), fusionnés par `js/catalogue.js`. `js/sorts-phb.js` ajoute les 41 sorts du Manuel des joueurs 2024 absents du SRD : seules leurs caractéristiques de jeu sont reprises, les résumés sont rédigés pour l’appli et **leurs noms français ne sont pas les noms officiels** (à corriger d’après le Manuel en VF). La fenêtre « Liste de sorts » n’affiche que les sorts de la classe du personnage, avec le texte complet du SRD quand il existe.

`js/sorts-srd.js` est généré, ne le modifie pas à la main : télécharge le PDF officiel (lien sur https://www.dndbeyond.com/srd), puis lance `pdftotext -enc UTF-8 FR_SRD_CC_v5.2.1.pdf srd.txt` et `node tools/generer-sorts-srd.js srd.txt`.

Cette œuvre inclut du matériel issu du System Reference Document 5.2.1 (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible à l’adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est régi par la Licence Creative Commons Attribution 4.0 International, disponible à l’adresse https://creativecommons.org/licenses/by/4.0/legalcode.

## Campagnes (Supabase)

Au démarrage, l’appli propose de créer ou de rejoindre une campagne (pseudo + code à 6 caractères), ou de rester sur les fiches de l’appareil. Les fiches d’une campagne sont enregistrées en ligne sur Supabase et partagées avec tout le groupe ; chacun ne peut modifier que les siennes (connexion anonyme propre à chaque appareil).

- Schéma de la base : `supabase/001_campagnes.sql` (à exécuter dans le SQL Editor de Supabase), annulation : `supabase/001_campagnes_annulation.sql`.
- Instance de combat : `supabase/002_combat.sql` (après 001), annulation : `supabase/002_combat_annulation.sql`. « Début du combat » lance ou rejoint le combat de la campagne ; chacun voit les PV, la CA et les états de ses alliés (jamais les ennemis) ; « Round suivant » et « Fin du combat » s’appliquent à tout le groupe.
- Dans Supabase, activer Authentication → Sign In / Providers → **Allow anonymous sign-ins**.
- L’adresse du projet et la clé publique sont dans `js/campagne.js` (elles sont faites pour être publiques).
- Si un appareil perd ses données de navigateur, il ne peut plus modifier ses fiches : exporte-les régulièrement.

## Objets maison

Dans le Sac, « Nouvel objet maison » crée un objet inventé par le MJ. Son crayon ouvre l’éditeur : description, harmonisation requise, charges (avec leur recharge) et modificateurs (CA, caractéristique en bonus ou fixée, jets de sauvegarde, compétence, attaques et dégâts avec une arme, attaques et DD des sorts, initiative, vitesse, PV max, résistance, immunité, avantage, autre effet). Les bonus s’appliquent tout seuls à la fiche tant que l’objet est équipé (★) et, s’il le demande, harmonisé ; une valeur négative fait une malédiction. Les résistances et immunités sont visibles par les alliés en combat.

## Importer une fiche (JSON)

« Importer un fichier » (Réglages, ou fenêtre Personnages dans une campagne) reconnaît trois formats : la sauvegarde de l’appli (plusieurs personnages), une fiche seule de l’appli, et l’ancienne fiche Daelynn (« Copier la fiche », collé dans un fichier .json). Les sorts importés sont reliés au catalogue (incantation, portée, durée, effet, texte du SRD). Dans une campagne, chaque fiche importée devient une nouvelle fiche en ligne, à toi.

## Groupe et animations

- **Groupe** (bouton dans l’en-tête, en campagne) : une carte par personnage de la campagne avec PV, CA, Perception passive, DD des sorts, vitesse et états, mise à jour en direct, hors combat aussi.
- **Animations** : un effet visuel par type (feu, froid, foudre, tonnerre, acide, poison, nécrotique, radiant, psychique, force, coup physique, soin, boost, contrôle, environnement, magie) quand on lance un sort ou qu’on note des dégâts, un soin, un boost ou un effet d’environnement. En combat, la ligne d’un allié s’illumine quand il agit. Désactivables dans les Réglages (et coupées si le système demande moins d’animations).
