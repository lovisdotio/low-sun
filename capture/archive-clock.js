// Réservé aux montages du 11 décembre. Leurs pistes et leurs raccords
// sont calés sur l'ancienne anticipation. Aucune importation dans le jeu.
export function useArchiveClock(crash) {
  const watch = crash.guette.bind(crash);
  crash.guette = () => {
    if (crash.playerDyn) return watch();
    const {p,traffic} = crash.world;
    if (p.v < 18 || crash.slowHold > 0.1) return;
    for (const car of traffic) {
      const gap = car.s - p.s, closing = p.v - car.cur * car.dir;
      if (gap < 4.9 || gap > 16 || Math.abs(car.d - p.d) > 1.25 ||
          closing < 9 || (gap - 4.9) / closing > 0.13) continue;
      crash.slowHold = 0.2;
      crash.slowTarget = 0.42;
      return;
    }
  };
}
