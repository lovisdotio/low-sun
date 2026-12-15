# Low Sun • Montage de 30 secondes

Servir la racine du dépôt en HTTP. Charger `index.html?capture=1&film=1`. Attendre `window.ready === true`, puis récupérer chaque image avec `await window.renderAt(i / 30)` pour les indices 0 à 899. Le résultat est le canvas 1920 × 1080 sans interface. L'appel prend des secondes absolues. Les erreurs sont aussi disponibles dans `window.filmError`.

L’horloge physique avance par pas entiers de 1/120 s. Chaque prise ouvre une instance neuve du jeu avec ses propres paramètres et une graine fixe. Les images intermédiaires passent par la simulation sans dessin. À l’image demandée, les six faces de réflexion sont recalculées pour éviter qu’un saut dans le temps ne laisse d’anciens reflets. Un retour en arrière recharge la prise. Les trajectoires, les déformations et les caméras de choc sont celles du jeu. Le montage choisit les plages et leur vitesse.

## Sept prises retenues

Les temps indiquent le début du plan et le premier impact audible dans le film. Les hauteurs sont celles du centre physique du coupé. Le nombre de véhicules provient du compteur de série du jeu pendant l’extrait, hors coupé.

| Début | Impact | Prise | Monde et conduite | Choix de montage |
| --- | --- | --- | --- | --- |
| 0,00 s | 1,50 s | 0 | Côte, départ 550 m | Approche à 247 km/h et vue au ras de la roue. Coupe avant que la voiture sorte du cadre. |
| 3,50 s | 4,50 s | 1 | Port, niveau 2, trajectoire 2,65 | Trois contacts rapprochés de profil, poursuite et retournement. |
| 7,50 s | 8,30 s | 2 | Canyon, départ 707 m | Point culminant à 10,63 m, suivi latéral et réception vue de haut. |
| 12,50 s | 13,20 s | 6 | Néon, niveau 6, pilote vise | Quinze véhicules pris dans la série. Le coupé reste au centre du carambolage. |
| 16,50 s | 17,30 s | 3 | Néon, niveau 8, pilote vise | Envol à 5,65 m au-dessus du convoi et cinq angles de vue. |
| 21,00 s | 21,60 s | 4 | Néon, départ 3 400 m | Contrepoint aérien nocturne à 8,95 m. |
| 24,50 s | 25,50 s | 5 | Côte, niveau 1, trajectoire 1,2 | Retour à la côte, envol à 4,64 m puis série de quatorze véhicules. |

Le cadrage et les changements d’angle ont pesé autant que le nombre de collisions. La prise 11 déclenchait une série plus dense à Néon, mais sans retournement et avec 320 échantillons bien cadrés sur les 511 qui suivent le premier choc, contre 459 pour la prise 6. Au port, la prise 1 a gardé une vue proche sur 486 échantillons, contre 311 pour la prise 7.

## Reproduction locale

Les relevés et le mix audio se génèrent localement. Depuis la racine, créer leurs dossiers avec `mkdir -p capture/telemetry capture/telemetry2`. Générer les relevés des prises du montage avant de lancer la vérification ou le mixage. Les mesures ci-dessous décrivent le montage d’origine.

- Pour recalculer la prise 3 avec le calage du film, utiliser `node capture/takes.mjs archive 3`. Pour le montage long, utiliser `node capture/takes2.mjs archive` suivi de l’identifiant. Les anciens journaux de repérage restent des archives de la sélection initiale.
- `node capture/verify-film.mjs` rejoue le découpage de `edit.js` à la cadence de sortie, avec la simulation et la caméra réelles. Le banc remplace le DOM et le GPU. Sur 900 poses successives, le centre du coupé se projette dans le champ 900 fois. Les 584 poses coïncidant avec un échantillon de la trace à 60 Hz concordent à 0,0006 près. Les 28 plans correspondent aux changements de caméra et de prise. Ce contrôle ne détecte pas une occultation par un objet.
- `node capture/soundtrack.mjs` régénère `capture/low-sun-30.wav`. FFmpeg décode les sons locaux du jeu. Le mix stéréo à 48 kHz associe les contacts du jeu, le moteur, le vent et les débris à une partition synthétisée à 120 BPM. Durée exacte de 1 440 000 échantillons par canal. Mesure EBU R128 de −12,6 LUFS et crête vraie de −1,5 dBTP.
- `node tests/check.mjs --glsl` vérifie les huit niveaux et compile les programmes GLSL hors ligne avec glslc. La cadence GPU nécessite le test sur Metal.

Le montage long accessible avec `&cut=best` utilise `edit_best.js` et `telemetry2/`. Les épreuves 5 et 8 ont été recadrées au port et à Neon Bay. `node capture/verify-film.mjs --long` contrôle les 1 740 poses du montage de 58 secondes.

## Détails visuels

La côte reçoit une mosaïque turquoise et laiton sur la promenade et de la peinture réfléchissante. À Néon, les joints de trottoir s’éclairent et les reflets se déplacent dans les flaques avec la caméra. La chaussée transversale se poursuit sur le quai du port avec des bandes de sécurité. Les parois du canyon reçoivent des strates ferrugineuses et les accotements des dépôts de sable. Le code GLSL est spécialisé par monde, sans nouvelle passe de rendu ni texture supplémentaire. Le calcul du réseau de fissures et des joints fins est réservé aux fragments visibles de la vue principale.
