# Musée des Réussites 2006–2046 · Cyber Escape « La Salle Effacée »

Nuit de l'Info 2026 · sujet 1 (le musée des réussites de l'Humanité) · défi **Cyber Escape Challenge** (AMAN Technologies / SupNum).

Le virus `Oubli.exe` a chiffré l'aile 2036–2046 du musée. MNÉMO, le guide IA venu de 2046 (et un peu corrompu), accompagne le joueur à travers **5 niveaux** de cybersécurité, jouables **uniquement sur l'ordinateur du musée 3D**. Chaque niveau résolu **restaure une œuvre dans le musée lui-même**.

| # | Station | Catégorie | Ce que le joueur fait vraiment |
|---|---------|-----------|--------------------------------|
| 1 | La porte | Web Security | Modifier le cookie `mnemo_badge` (`visiteur` → `conservateur`) : faille « confiance au client » |
| 2 | La vitrine | Cryptographie | Déchiffrer un Vigenère (clé `NUIT`, trouvée derrière la porte) |
| 3 | Le courriel | Ingénierie sociale | Démasquer un hameçonnage : survoler le lien (barre d'état), lire la source (SPF/DKIM/DMARC en échec), lire l'URL de droite à gauche → domaine réel |
| 4 | Les journaux | Réponse à incident | Analyser un journal de connexion avec un `grep` intégré : distinguer l'IP bloquée (leurre) de celle qui a forcé le compte `admin` |
| 5 | La capsule | Digital Forensics | Trouver les données cachées après le bloc `IEND` d'un vrai PNG (analyseur hexadécimal intégré, ou `strings`) |

Après chaque énigme : une fiche **« ce que vous venez d'apprendre »** avec la faille et sa défense.

## Le musée en 3D (mode par défaut)

Le joueur incarne le **gardien de nuit** du musée, en vue à la 3e personne, avec sa lanterne. Il explore un vrai musée en 3D (Three.js 0.160, construit entièrement en code, sans modèle ni image téléchargés) :

```
                 [ AILE 2036–2046 (hologramme) ]
                        porte verrouillée
[ GALERIE 2006 ] — [ GRAND HALL : pupitre 📖 · cristal 💎 · ordinateur 🖥 ] — [ GALERIE 2026 ]
                          [ GALERIE 2016 ]  ← départ
```

- **Le registre** sur son pupitre (`E`) ouvre le **livre 3D des salles** en surimpression. C'est le même livre que la version 2D.
- **L'ordinateur du musée** (`E`) ouvre le **Cyber Escape Challenge** dans un écran cathodique : au démarrage, une séquence de boot MNÉMO OS, puis la Salle Effacée : **Oubli.exe** en « boss » avec une barre de vie (une barre perdue par niveau, il encaisse chaque coup et finit grisé et barré), et les 5 niveaux en **puces reliées par un circuit** qui s'allume en vert au fil des réussites. Le Cyber Escape n'existe plus dans le site 2D : les liens « Restaurer » y lancent le musée 3D. Seule exception : si la 3D ne peut pas charger (pas de WebGL ni de réseau), il réapparaît dans la page en secours.
- **Les vitrines** de chaque galerie (`E`) affichent la fiche de l'œuvre et le commentaire de MNÉMO.
- **Le monde réagit au jeu** : à chaque énigme résolue, le Cœur de Mémoire passe du rouge au cyan et une fissure de la porte 2046 disparaît. À 5/5, la porte s'enfonce dans le sol, l'aile s'illumine (sol en grille holographique) et le gardien peut y entrer. Les souvenirs qui fuyaient le cristal y reviennent.
- **Commandes** : `Z Q S D` / `W A S D` (touches physiques, AZERTY ou QWERTY), `↑ ↓` pour avancer et reculer, `← →` ou glisser pour tourner la caméra, `E` ou `Entrée` pour interagir, `Échap` pour fermer. Sur mobile : un joystick virtuel et un bouton « Interagir ».
- **Mode accessible (2D)** : un bouton en haut à droite bascule vers le site 2D, avec la même progression. Le choix est mémorisé. Si la 3D ne se charge pas (pas de réseau, pas de WebGL), la version 2D reste utilisable.
- Le rendu est en pause dès qu'une surimpression est ouverte. Avec `prefers-reduced-motion`, la caméra ne se balance pas et il n'y a pas de particules.

## Le musée (version 2D, mode accessible)

- 4 salles, de 2006 à 2046. Les inventions après 2026 sont fictives et signalées comme telles.
- **Le Registre (livre 3D)** : les salles sont les pages d'un livre ancien en cuir et laiton, et les pages se tournent en 3D (CSS pur). Couverture → sommaire → une salle par page. Le verso de chaque page est une **planche gravée** qui annonce la salle suivante. On tourne les pages avec les boutons, les onglets-rubans (2006, 2016, 2026, 2036), les flèches du clavier ou le doigt (glisser). Sur mobile, une page à la fois. La page de l'aile 2046 devient un **hologramme** une fois restaurée. La visite guidée et le lien de fin du Cyber Escape ouvrent le livre à la bonne page. Seule la page visible est accessible au clavier et aux lecteurs d'écran (`inert`).
- **Visite guidée avec MNÉMO** (bouton d'accueil ou menu) : 14 étapes. MNÉMO commente chaque œuvre, la met en lumière et assombrit les autres. Navigation avec les flèches ← → et Échap. Dans l'aile 2046 encore corrompue, MNÉMO « ne se souvient plus » et propose d'aller la restaurer dans le Cyber Escape. Une fois l'aile restaurée, ses commentaires changent.

### Identité visuelle : « Le Cabinet de Curiosités »

Un musée d'histoire naturelle (marbre, noyer, plaques de laiton gravées, police Cormorant Garamond) envahi peu à peu par 2046 (hologrammes cyan, JetBrains Mono). **Le temps se voit en défilant** : chaque salle est une archive dans le style de son époque (bocal de verre skeuomorphe en 2007, design plat en 2016, solarpunk en 2031, hologramme en 2046), et l'en-tête affiche « Vous êtes en 2006 → 2046 ». Le Cyber Escape, MNÉMO et la visite guidée appartiennent au futur, sur fond sombre.

3 détails cachés :
1. Les plaques de laiton **captent la lumière** : le reflet suit le curseur.
2. La visite guidée donne un **billet « Visiteur n°0046 »**, poinçonné à chaque étape.
3. La corruption d'Oubli.exe **fissure le marbre** de l'aile 2046. Une fois l'aile restaurée, les fissures disparaissent et l'aile devient un hologramme.

### Le Cœur de Mémoire (objets 3D + 2D animés, page d'accueil)

- **3D (CSS pur)** : une vitrine de verre à cadre de laiton, posée sur un socle de marbre. Elle tourne seule et on peut la faire pivoter en la glissant (souris ou doigt). À l'intérieur flotte un cristal à 8 faces, la mémoire de MNÉMO.
- **2D (canvas)** : des fragments de souvenirs (années, étoiles) flottent autour du cristal.
- **L'idée** : le cristal **reflète la progression du Cyber Escape**. Corrompu, il est rouge et vacille, et les souvenirs **s'en échappent** et s'effacent vers le haut. Chaque énigme résolue le fait virer du rouge au cyan. Une fois l'aile restaurée, les souvenirs **reviennent** dans le cristal. Le jeu change visiblement la page d'accueil.
- Décoratif (`aria-hidden`), avec un statut lisible en texte. Animation en pause quand la vitrine est hors de l'écran, et vitrine fixe sans particules avec `prefers-reduced-motion`.

Contrastes vérifiés par calcul (tous ≥ 4.5:1, AA). Tous les visuels sont en CSS/SVG, sans image ni dépendance.

## Checklist du défi

- [x] Section « Cyber Escape Challenge » dans l'application principale : l'ordinateur du musée 3D (même page, section `#cyber-escape` affichée en surimpression)
- [x] Mission de 2 à 3 énigmes minimum : 5 niveaux, de 5 catégories différentes
- [x] Le joueur propose ses réponses et sait s'il a réussi (retour immédiat, messages d'erreur, 3 indices par énigme)
- [x] Lien avec le contexte de l'appli : les énigmes restaurent l'aile 2036–2046 du musée, histoire tirée du sujet (« vos souvenirs du futur s'effacent »)
- [x] Pas une appli indépendante : même page, même navigation, la progression met à jour la liste des salles
- [x] Bonus 2D : salle animée en CSS, guide animé, effet de glitch, barre de mémoire qui baisse, flash à chaque restauration
- [x] **Bonus 3D** : un musée explorable à la 3e personne. Le jeu se lance depuis un ordinateur dans le musée, et chaque énigme modifie l'environnement 3D (cristal, porte, aile)

En plus :
- [x] **Réponses jamais stockées en clair** : on compare des empreintes SHA-256 (`crypto.subtle`). Le code de vérification ne contient aucune solution : en lisant le JS, on ne trouve que les indices (le 3e indice de la porte donne la réponse, volontairement) et la pièce à conviction de l'énigme 3, qu'il faut de toute façon analyser.
- [x] Accessible : navigation au clavier, focus géré, `aria-live` pour MNÉMO, `prefers-reduced-motion`, éditeur de badge de secours pour jouer sans DevTools (mobile)
- [x] Responsive (testé à 375 px, aucun défilement horizontal)
- [x] Progression sauvegardée (localStorage), bouton « Rejouer »

## Lancer en local

Double-cliquer sur `index.html` suffit (testé dans Chrome en `file://`) : `world.js` est un script classique, et comme Chrome bloque les cookies en `file://`, le badge du niveau 1 passe alors dans le Local Storage (l'indice le dit). Il faut seulement Internet pour charger Three.js et les polices. Avec un serveur, le niveau 1 utilise un vrai cookie :

```
python -m http.server 8093
```
puis http://localhost:8093

## Déployer (GitHub Pages)

```
git init; git add .; git commit -m "Musée 2046 + Cyber Escape"
git branch -M main
git remote add origin https://github.com/<equipe>/<repo>.git
git push -u origin main
```
GitHub → Settings → Pages → Source : « Deploy from a branch », `main` / `root`. Le site est servi en https, ce qu'exige `crypto.subtle`.

## Fichiers

- `index.html` : l'application (le musée) et la section du défi
- `museum.js` : salles et œuvres. L'aile 2036–2046 écoute l'événement `escape:progress`.
- `showcase.js` : le Cœur de Mémoire (vitrine 3D, fragments 2D), à l'écoute de `escape:progress`
- `world.js` : le musée 3D (Three.js depuis jsDelivr, version figée 0.160.0). Le registre et l'ordinateur ouvrent les sections `#salles` et `#cyber-escape` existantes ; le monde écoute `escape:progress`.
- `escape.js` : le mini-jeu, autonome. Pour l'intégrer dans une autre appli : un `<div id="escape">` + le script.
- `style.css` : la charte

## Script de démo (2 minutes)

1. **0:00** « On revient de 2046, nos souvenirs s'effacent. On en a fait un musée. » Entrer dans le musée 3D. Le gardien traverse la galerie 2016 (s'arrêter devant une vitrine, `E`, blague du trou noir), puis entre dans le grand hall : le cristal est rouge et la porte 2046 est fissurée.
2. **0:20** Au pupitre, `E` : le **Registre** s'ouvre, tourner une page. `Échap`. Aller à l'**ordinateur**, `E` : le Cyber Escape s'ouvre dans l'écran cathodique.
3. **0:35** La porte : présenter le badge → refus (blague de MNÉMO). F12 → Application → Cookies → `conservateur` → accepté. Lire la fiche « confiance au client ».
4. **0:55** La vitrine : texte chiffré, la clé « NUIT » vient de la note derrière la porte → taper `AURORE`. AURORE, la centrale à fusion de Nouakchott, se rallume.
5. **1:10** Le courriel : survoler le lien, la barre d'état trahit `oubli-exe.net`. **1:20** Les journaux : `grep admin`, l'IP bloquée est un leurre, l'autre est entrée. Oubli.exe perd ses barres de vie.
6. **1:35** La capsule : ouvrir l'analyseur hexadécimal, montrer le leurre `Author` puis le texte après `IEND` → `MEMOIRE-2046`.
7. **1:45** `Échap` : retour dans le musée 3D. Le cristal est cyan, la porte s'enfonce dans le sol. Le gardien entre dans l'aile holographique : « Bienvenue en 2046 ».
8. **1:55** Le clou : « Ouvrez F12 : la vérification ne compare que des empreintes SHA-256. »

## Texte de soumission pour le jury

> **La Salle Effacée** : un escape game de cybersécurité au cœur de notre Musée des Réussites 2006–2046, un musée qu'on explore en 3D.
> Vous êtes le gardien de nuit. Le registre des salles vous attend sur son pupitre, mais le virus Oubli.exe a verrouillé l'aile du futur. Sur l'ordinateur du musée, guidé par MNÉMO, une IA de 2046 dont la mémoire s'éteint, le joueur affronte Oubli.exe en cinq niveaux avec de vraies techniques : falsification de cookie (Web Security), déchiffrement de Vigenère (Cryptographie), démasquage d'un hameçonnage (Ingénierie sociale), analyse de journaux au grep (Réponse à incident) et données cachées après la fin d'un PNG (Digital Forensics). Chaque énigme guérit le cristal de mémoire, efface une fissure de la porte et se termine par une fiche « la faille et comment s'en défendre ». Au cinquième, la porte s'ouvre et l'aile 2046 renaît en hologramme.
> Un jeu de cybersécurité doit être sûr lui-même : la vérification ne compare que des empreintes SHA-256, jamais les solutions en clair. Ouvrez F12, on vous y invite. Le musée se visite en 3D (clavier, souris ou joystick tactile) ou en version 2D accessible, et le jeu reste jouable sur mobile sans outils de développement.

## État honnête

- Testé : visite guidée (clic, flèches, Échap, retour du focus, commentaires avant et après restauration), affichage étroit.
- Testé : parcours complet automatisé dans Chromium (mauvaises réponses, indices, éditeur de badge, 3 bonnes réponses, rapport, restauration du musée), affichage 375 px.
- Testé (musée 3D, Chromium) : déplacement et collisions, pupitre → livre, ordinateur → escape, vitrines → fiches, porte bloquante puis ouverte après 3/3, entrée dans l'aile, joystick mobile, bascule 2D ↔ 3D. Coût mesuré : environ 12 ms par image en 1280×800, soit 60 i/s atteignables sur la machine de test. La fréquence réelle n'a pas pu être mesurée, car le navigateur de test était en arrière-plan.
- Testé (5 niveaux, Chromium, par script) : les 5 bonnes réponses (et le nom d'hôte complet accepté au niveau 3), mauvaise réponse, survol et clic du lien piège, grep (15 lignes sur 26 pour `admin`), barre de vie et état final d'Oubli.exe, rapport (0/15 indices), porte ouverte à 5/5 et entrée dans l'aile, liens « Restaurer » depuis le 2D et depuis le livre en 3D, Cyber Escape masqué en 2D. Visuel vérifié en capture à 1280×800 (salle et circuit). Les écrans des niveaux 3 et 4 et la séquence de boot n'ont pas pu être capturés (navigateur de test en arrière-plan).
- Non testé : Firefox/Safari, lecteur d'écran réel, GitHub Pages en ligne, vrai téléphone (fps et confort du joystick).
- Limite connue : tout est côté client. Un joueur déterminé peut lire la logique et les indices dans `escape.js`, ce qui fait partie de la leçon de l'énigme 1. Les réponses elles-mêmes restent protégées par le hachage, mais des réponses courtes comme `AURORE` pourraient être retrouvées par force brute d'un dictionnaire.
