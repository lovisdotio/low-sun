# Low Sun · Pilotage

Low Sun est un jeu WebGL 2 de conduite et de carambolages. Les quatre mondes partagent huit défis. Le navigateur conserve les médailles et les records.

Tous les chemins sont relatifs à `index.html`. Servir le dossier en HTTP statique avec les modules JavaScript en `text/javascript` ou `application/javascript`. Aucune compilation, installation ou connexion à un service externe. Pour un essai local, depuis ce dossier, la commande `python3 -m http.server 8097 --bind 127.0.0.1` sert la page sur http://127.0.0.1:8097/. Le chargement direct du fichier sur disque peut bloquer les modules et les ressources.

## Charger et modifier le jeu

Le jeu livré utilise `pilotage.js`, déjà assemblé. Pour travailler directement sur les sources, ouvrir `index.html?demo=0&monde=neon&source=1`. Les captures avec `cap` gardent aussi les modules séparés. Après une modification de `src/` ou des maillages dans `decor/`, lancer `python3 atelier/horizon/assembler.py` à la racine du dépôt. Ce script utilise esbuild 0.28.2 et renouvelle les identifiants de cache dans la page et dans le moteur. Si le navigateur refuse le fichier assemblé, le chargeur peut encore ouvrir les sources. Une panne pendant l’initialisation affiche l’étape et le message d’origine.

## Jouer

`index.html` ouvre le titre. Les flèches haut et bas ou la croix de la manette changent la sélection. Entrée, Espace ou A valident le choix. J ouvre les carrefours et V la démonstration. Les liens de visite comme `?monde=canyon&s0=25` conservent la position pour Drive. Ajouter `&demo=0` lance directement la conduite.

| Entrée | Effet |
| --- | --- |
| `?demo=1` | Démo automatique en boucle. Une commande rend la main immédiatement. |
| `?demo=0` | Conduite libre avec collisions, sans scénario de démonstration. |
| `?mode=normal` | Promenade avec assistance. |
| `?mode=carrefour` | Carte des huit défis. Une médaille de bronze ouvre le suivant. |
| `?mode=carrefour&niveau=1` | Départ à Rush Hour. |
| `?demo=1&monde=neon` | Démo nocturne. Les autres mondes sont `cote`, `port` et `canyon`. |

- **Clavier** — Flèches, WASD ou ZQSD. Espace freine. À vitesse soutenue, freiner en braquant déclenche la glisse. Relâcher le frein pour raccrocher les pneus. En l'air, gauche et droite permettent de contrôler le roulis. Entrée passe la fin d'un crash. V relance la démo en conduite libre.
- **Téléphone** — Un doigt accélère, deux freinent. Incliner l'appareil ou glisser horizontalement. L'inclinaison dépend de l'autorisation du navigateur et du contexte sécurisé. Le glissement reste disponible en cas de refus.
- **Manette** — Stick gauche pour la direction et le roulis, RT pour accélérer, LT pour freiner, A pour passer la fin d'un crash, Start pour recommencer.
- **Menus** — J pour les carrefours, Tab pour les mondes, C pour les collisions, P pour le profil, L pour le classement, M pour couper le son. R change de piste en conduite libre et recommence le défi pendant un carrefour.
- **Audio et sauvegarde** — Le son démarre au premier geste. Les records et la progression restent dans le stockage du navigateur, sous les clés propres à Pilotage. La démo ne classe aucun score.

## Best-of de 30 secondes

`index.html?capture=1&film=1` rejoue sept prises sur les quatre mondes. Attendre `window.ready`, puis appeler `await window.renderAt(i/30)` pour chacune des 900 images. Le [journal de sélection](capture/README.md) décrit les 42 essais, les angles et les tests. Le script `capture/soundtrack.mjs` génère la bande-son à partir des relevés de ces prises.

## Capture WebKit

Pour un plan sans interface, charger `index.html?cap=1&demo=1&hud=0&scale=1&dpr=1`. Le mode capture désactive l'horloge automatique. Attendre `window.__ready`, puis `await window.game.ready` pour le maillage et les passants. `window.__frame(1000 / 60)` avance d'une image à 60 Hz. Le paramètre est un **intervalle en millisecondes**, limité à 250 ms par appel. `window.__shot(0.95)` renvoie le canevas JPEG en URL de données.

Sur la côte, la démo commence à l'abscisse 558 m. Le premier choc survient vers 6,5 s. Pour observer un carambolage nocturne, utiliser `?cap=1&hud=0&mode=carrefour&niveau=6&monde=neon&tout=1&nbot=1.95`. Pour un passage piloté par un outil, utiliser `?cap=1&demo=0` et définir `window.__input = {steer: 0, gas: 1, brake: 0}` avant l'appel à `__frame`.

## Finition du 12 décembre 2026

Les commandes, les lois de mouvement, le pas de simulation de 1/120 s, la résolution des contacts et les seuils de médaille restent ceux du 11 décembre. Le premier contact arrive parfois un peu plus tôt, ce qui peut modifier la suite de l’accident.

- **Course** — Les trois segments sous le score représentent le bronze, l’argent et l’or. Le bilan indique les points manquants et le prochain carrefour débloqué. La carte propose le premier objectif encore accessible. Un résultat inférieur conserve le record précédent.
- **Conduite et caméra** — La conduite garde sa cadence jusqu’au premier choc. Le rendu en direct arrondit le temps cumulé au pas de simulation le plus proche. Le jeu reprend ses cadrages, son roulis et ses focales de la première version en ligne. Pendant l’accident, la caméra peut encore anticiper un choc secondaire. Le joueur retrouve le temps normal dès la reprise en main.
- **Éclairage** — Au contact, la tôle renvoie un éclat étroit et la chaussée humide étire son reflet selon l’angle de vue. La source reste celle des étincelles. L’exposition de la scène est inchangée.
- **Image** — Les quatre ambiances sont réglées dans `src/sh_post.js`. Les structures du port, les strates du canyon, les reflets du coupé à Neon Bay se trouvent dans `src/mondes.js` et `src/sh_mondes.js`.
- **Chargement et rendu** — Les programmes WebGL partagent les shaders communs. La préparation utilise la compilation parallèle quand elle est disponible. Le jeu prépare les effets du premier choc avant de lancer le chronomètre. `src/visibility.js` filtre les objets hors champ et les faces réfléchies. La définition interne suit la cadence des images, avec une remontée réservée aux moments calmes.
- **Son** — Les contacts sont placés en stéréo selon la caméra. Le moteur et la radio baissent brièvement lors du choc. Le verre, les débris et les retours sonores ont des enveloppes distinctes.
- **Capture** — Le compteur de vitesse avance aussi en lecture image par image. Pour un test reproductible, `?cap=1&filmTake=1&demo=1` active `window.__seekTake(2 * i)` pour l’image `i` à 60 Hz. Les appels sont croissants. L’option film fixe le canevas à 1920 × 1080. Utiliser `__frame` sans cette option pour tester le portrait.
- **Archives** — Le lecteur des montages du 11 décembre, ses relevés et ses tests utilisent `capture/archive-clock.js`. L’ancienne anticipation y préserve les raccords et la synchronisation sonore. Le jeu et les nouvelles prises utilisent le temps corrigé.

## Base de pilotage du 11 décembre

- **Simulation** — `src/main.js`, `world.js`, `engins.js`, `crash_cam.js`. Horloge à 120 Hz, calcul des masses à l'apparition des véhicules et tirages de caméra indépendants des contacts. Le rendu et les transferts GPU suivent la cadence de l'écran.
- **Chocs et dégâts** — `src/crash.js`, `crash_phys.js`. Friction calculée après l'impulsion normale, seconde passe sur les contacts multiples, torsion liée au bras de levier, absorption répartie selon les masses. Les sondes latérales suivent les creux. Une petite bosse ne redresse plus une portière enfoncée. Le toit se tasse à la réception. Les roues restent attachées, fumée et incendies désactivés par défaut.
- **Conduite et cascades** — `src/pilotage.js`, `pilotage.css`. Transfert de charge amorti, train arrière qui décroche sous freinage, roulis contrôlable en vol. Les mètres de glisse et de vol et les rotations complètes rapportent des points. Le cadran affiche vitesse, rapport et figure en cours.
- **Image** — `src/sh_carmesh.js`, `sh_car.js`, `sh_engin.js`, `sh_common.js`, `sh_world.js`. Vernis et base métallisée, reflets sur les plis de tôle, filets crème anticrénelés, optiques striées et reflets séparés sur route humide. Les éclairs de contact éclairent le décor proche. L'ombre du coupé suit sa rotation en vol. Marquage des engins en 5 × 7.
- **Coût de rendu** — En régime courant, quatre faces du cube de réflexion renouvelées par image sur ordinateur et deux sur téléphone, contre six et trois dans la base. Rafraîchissement complet au départ et après un déplacement brutal. Carte d'ombre de 512 px sur téléphone et de 1 024 px sur ordinateur. La résolution de scène reste adaptative. Les 223 répliques sont chargées à raison d'une d'avance par catégorie, avec deux décodages simultanés au maximum pour la voix.

## Vérification hors navigateur

Avec Node 26, lancer `node tests/check.mjs`. Ajouter `--glsl` si `glslc` est disponible. Le test exécute les huit carrefours, compare le premier à 30, 60 et 120 Hz, vérifie la démo et la prise de contrôle, les commandes tactiles et clavier, les fichiers locaux, les 24 médailles, le mixage, la compilation asynchrone, les reflets, les dégâts et 250 résolutions d'impulsion. Un cas isolé se lance avec `node tests/run.mjs 'demo=1' 60 16 desktop glsl`.

Le banc fait tourner les modules réels du jeu. Il simule le DOM, le contexte WebGL et le décodage audio. Pour la compilation hors ligne, il remplace uniquement la directive de version GLSL ES 3.00 par 3.10, requise pour la cible SPIR-V de glslc. Ces contrôles ne mesurent ni la cadence GPU réelle ni le rendu final de WebKit.

## Décors en volume et pièces détachées

Le moteur charge `decor/pieces.bin` et le paquet de la scène active (`decor/neon.bin`, `decor/port.bin`, `decor/canyon.bin` ou `decor/cote.bin`). Conserver ces fichiers avec `decor/index.js`, qui donne les décalages de chaque modèle. Le jeu charge les modèles en parallèle et peut démarrer avec les volumes d’origine si le réseau tarde. La capture attend leur chargement.

Les correspondances du mobilier se trouvent dans `src/props.js`. Chaque objet conserve son volume de collision et son identifiant. Quand un objet casse, le même simulateur entraîne les fragments détaillés. Les éléments de paysage et d’architecture de `src/districts.js` habillent le fond ou s’appuient sur les volumes existants. Les reflets utilisent le décor simplifié. La voiture utilise toujours `car/coupe.glb`. La calandre, les prises d’air et la plaque font partie du fichier.

Lancer `node tests/props.mjs` pour rejouer quatre chocs et contrôler le comportement si le fichier de décor manque. Ces tests sont inclus dans `node tests/check.mjs --glsl`.

## Matières, lumière et niveaux de détail

Le coupé utilise le même repère local pour le conducteur, le train roulant et les pièces déformables. Les détails décoratifs partagent les volumes des objets auxquels ils sont fixés. Chaque travée de barrière peut céder séparément.

La carte locale `decor/grain.bin` contient 512 × 512 pixels RGBA8, dans l’ordre granulat, pente horizontale, pente verticale et usure. Le chargement démarre sur un pixel neutre et le conserve si le fichier manque. En qualité haute, les canaux libres de la passe d’occlusion à demi-résolution reçoivent les reflets locaux de la route. Le profil tactile par défaut garde les reflets d’environnement et omet cette passe. La qualité haute reste accessible avec `?q=high`.

`node tests/props.mjs` vérifie aussi le démarrage avec un téléchargement interrompu. Avec `glslc` installé, `node tests/check.mjs --glsl` vérifie le jeu et les programmes graphiques.

## Terrasses et mobilier

Les huit passants peuvent s’asseoir face à leur table. La direction du siège voyage avec le client dans `casse.js`. Les quatre poses de base sont calculées au chargement dans `pietons3d.js`. Chaque modèle utilise les poses compatibles avec ses vêtements. Les lignes de matrices réservées aux personnes en mouvement restent séparées. Au-delà de 78 m, le moteur réutilise les silhouettes du décor.

Les modèles du premier plan peuvent avoir une variante `Far` qui allège le rendu à distance, plus tôt sur écran tactile. Les accessoires des comptoirs et des tables suivent leur support. Les roues et les montants des chariots cavaliers reprennent la translation de la cabine dans le programme de rendu du port. Le niveau de détail n’intervient pas dans les contacts.

Depuis ce dossier, `node tests/terrasse.mjs` contrôle les sièges, la fragmentation du mobilier, les variantes de détail et la reconstruction de la rue après un choc.

## Tôle et relief

Les huit épreuves gardent les mêmes numéros et les mêmes sauvegardes. La cinquième se joue à Iron Docks (Dockside Ring) et la huitième à Neon Bay (Night Convoy).

Dans `src/panels.js`, les maillages des voitures du trafic utilisent les demi-axes et les pivots des corps rigides. Le coupé du joueur conserve ses propres panneaux. `node tests/panels.mjs` vérifie les maillages et leur affectation pendant un accident.

Les falaises, corniches, baies, stores et quais sont placés dans `src/districts.js`. Le profil du sol reste indépendant des maillages. Les modèles lointains partagent les points principaux des modèles proches. Pour contrôler la conduite, les objets et les programmes graphiques, exécuter `node tests/check.mjs --glsl`.
