# Low Sun · Pilotage

Jeu WebGL 2 autonome. La base retenue est `game-demain` du 10 décembre 2026. Ses sources étaient identiques à celles de `versions/v44_freins-roues-interface-libre-10dec` au moment de la copie. Cette version réunit les carrefours et les engins, avec les derniers correctifs de circulation et de caméra, les cinq mondes et le style jaune et noir en conduite libre.

Tous les chemins sont relatifs à `index.html`. Servir le dossier en HTTP statique avec les modules JavaScript en `text/javascript` ou `application/javascript`. Aucune compilation, installation ou connexion à un service externe. Pour un essai local, depuis ce dossier, la commande `python3 -m http.server 8097 --bind 127.0.0.1` sert la page sur http://127.0.0.1:8097/. Le chargement direct du fichier sur disque peut bloquer les modules et les ressources.

## Jouer

`index.html` ouvre le titre. Entrée, espace ou A à la manette lance la conduite. J ouvre les carrefours et V la démonstration.

| Entrée | Effet |
| --- | --- |
| `?demo=1` | Démo automatique en boucle. Une commande rend la main immédiatement. |
| `?demo=0` | Conduite libre avec collisions, sans scénario de démonstration. |
| `?mode=normal` | Promenade avec assistance. |
| `?mode=carrefour` | Carte des huit défis. Une médaille de bronze ouvre le suivant. |
| `?mode=carrefour&niveau=1` | Départ à Rush Hour. |
| `?demo=1&monde=neon` | Démo nocturne. Les autres mondes sont `cote`, `port`, `canyon` et `polder`. |

- **Clavier** — Flèches, WASD ou ZQSD. Espace freine. À vitesse soutenue, freiner en braquant déclenche la glisse. Relâcher le frein pour raccrocher les pneus. En l'air, gauche et droite permettent de contrôler le roulis. Entrée passe la fin d'un crash. V relance la démo en conduite libre.
- **Téléphone** — Un doigt accélère, deux freinent. Incliner l'appareil ou glisser horizontalement. L'inclinaison dépend de l'autorisation du navigateur et du contexte sécurisé. Le glissement reste disponible en cas de refus.
- **Manette** — Stick gauche pour la direction et le roulis, RT pour accélérer, LT pour freiner, A pour passer la fin d'un crash, Start pour recommencer.
- **Menus** — J pour les carrefours, Tab pour les mondes, C pour les collisions, P pour le profil, L pour le classement, M pour couper le son. R change de piste en conduite libre et recommence le défi pendant un carrefour.
- **Audio et sauvegarde** — Le son démarre au premier geste. Les records et la progression restent dans le stockage du navigateur, sous les clés propres à Pilotage. La démo ne classe aucun score.

## Capture WebKit

Pour un plan sans interface, charger `index.html?cap=1&demo=1&hud=0&scale=1&dpr=1`. Le mode capture désactive l'horloge automatique. Attendre `window.__ready`, puis `await window.game.ready` pour le maillage et les passants. `window.__frame(1000 / 60)` avance d'une image à 60 Hz. Le paramètre est un **intervalle en millisecondes**, limité à 250 ms par appel. `window.__shot(0.95)` renvoie le canevas JPEG en URL de données.

Sur la côte, la démo commence à l'abscisse 550 m. Le premier choc survient vers 6,5 s. Les plans de vol et de réception se situent entre 7 et 15 s. Pour observer un carambolage nocturne, utiliser `?cap=1&hud=0&mode=carrefour&niveau=6&monde=neon&tout=1&nbot=1.95`. Pour un passage piloté par un outil, utiliser `?cap=1&demo=0` et définir `window.__input = {steer: 0, gas: 1, brake: 0}` avant l'appel à `__frame`.

## Modifications

- **Simulation** — `src/main.js`, `world.js`, `engins.js`, `crash_cam.js`. Horloge à 120 Hz, calcul des masses à l'apparition des véhicules et tirages de caméra indépendants des contacts. Le rendu et les transferts GPU suivent la cadence de l'écran.
- **Chocs et dégâts** — `src/crash.js`, `crash_phys.js`. Friction calculée après l'impulsion normale, seconde passe sur les contacts multiples, torsion liée au bras de levier, absorption répartie selon les masses. Les sondes latérales suivent les creux. Une petite bosse ne redresse plus une portière enfoncée. Le toit se tasse à la réception. Les roues restent attachées, fumée et incendies désactivés par défaut.
- **Conduite et cascades** — `src/pilotage.js`, `pilotage.css`. Transfert de charge amorti, train arrière qui décroche sous freinage, roulis contrôlable en vol. Les mètres de glisse et de vol et les rotations complètes rapportent des points. Le cadran affiche vitesse, rapport et figure en cours.
- **Image** — `src/sh_carmesh.js`, `sh_car.js`, `sh_engin.js`, `sh_common.js`, `sh_world.js`. Vernis et base métallisée, reflets sur les plis de tôle, filets crème anticrénelés, optiques striées et reflets séparés sur route humide. Les éclairs de contact éclairent le décor proche. L'ombre du coupé suit sa rotation en vol. Marquage des engins en 5 × 7.
- **Coût de rendu** — En régime courant, quatre faces du cube de réflexion renouvelées par image sur ordinateur et deux sur téléphone, contre six et trois dans la base. Rafraîchissement complet au départ et après un déplacement brutal. Carte d'ombre de 512 px sur téléphone et de 1 024 px sur ordinateur. La résolution de scène reste adaptative. Les 223 répliques sont chargées à raison d'une d'avance par catégorie, avec deux décodages simultanés au maximum pour la voix.

## Vérification hors navigateur

Avec Node 26, lancer `node tests/check.mjs`. Ajouter `--glsl` si `glslc` est disponible. Le test exécute les huit carrefours, compare le premier à 30, 60 et 120 Hz, vérifie la démo et la prise de contrôle, les commandes tactiles et clavier, les fichiers locaux, les dégâts et 250 résolutions d'impulsion. Un cas isolé se lance avec `node tests/run.mjs 'demo=1' 60 16 desktop glsl`.

Le banc fait tourner les modules réels du jeu. Il simule le DOM, le contexte WebGL et le décodage audio. Pour la compilation hors ligne, il remplace uniquement la directive de version GLSL ES 3.00 par 3.10, requise pour la cible SPIR-V de glslc. Ces contrôles ne mesurent ni la cadence GPU réelle ni le rendu final de WebKit.
