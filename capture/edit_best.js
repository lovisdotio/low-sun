// Montage « meilleurs crashs » : 13 prises choisies sur 398 (capture/takes2.mjs, classement2.json, revue image par image).
// Durées en images de sortie (30 Hz) ; plages en échantillons de télémétrie à 60 Hz.
const clips=[
  [8, "monde=cote&mode=carrefour&niveau=1&nbot=1.91&tout=1", [[60, 515, 663], [54, 665, 815], [42, 830, 1045]]],
  [188, "monde=canyon&mode=carrefour&niveau=7&nbot=0.2&tout=1", [[30, 650, 723], [54, 725, 875], [42, 890, 1230]]],
  [172, "monde=neon&mode=carrefour&niveau=6&nbot=2.09&tout=1", [[30, 572, 645], [54, 647, 797], [42, 812, 1103]]],
  [233, "monde=neon&mode=carrefour&niveau=8&nbot=2.21&tout=1", [[30, 683, 756], [41, 758, 828], [26, 913, 994], [29, 996, 1144]]],
  [31, "monde=port&mode=carrefour&niveau=2&nbot=vise&tout=1", [[30, 607, 680], [54, 682, 832], [42, 847, 1072]]],
  [66, "monde=canyon&mode=carrefour&niveau=3&nbot=2.56&tout=1", [[30, 595, 668], [54, 670, 820], [42, 835, 1050]]],
  [111, "monde=cote&mode=carrefour&niveau=4&nbot=1.24&tout=1", [[30, 542, 615], [54, 617, 767], [42, 782, 997]]],
  [397, "monde=neon&demo=1&s0=248", [[30, 314, 387], [23, 389, 426], [34, 476, 580], [63, 599, 784]]],
  [144, "monde=port&mode=carrefour&niveau=5&nbot=0.71&tout=1", [[30, 581, 654], [49, 656, 788], [19, 793, 845], [28, 930, 1070]]],
  [268, "monde=cote&demo=1&s0=1343", [[30, 283, 356], [54, 358, 508], [42, 523, 863]]],
  [219, "monde=neon&mode=carrefour&niveau=8&nbot=1.07&tout=1", [[30, 683, 756], [34, 758, 840], [29, 846, 934], [57, 963, 1088]]],
  [217, "monde=neon&mode=carrefour&niveau=8&nbot=vise&tout=1", [[30, 665, 738], [54, 740, 890], [42, 905, 1213]]],
  [277, "monde=cote&demo=1&s0=132", [[30, 314, 387], [54, 389, 539], [66, 554, 789]]]
];
export const fps=30,frames=[],takes=[];
for(const [id,params,segments] of clips){
  const query='filmTake=1&hud=0&scale=1&dpr=1&q=high&radio=0&voix=0&'+params;
  const take={id,world:params.match(/monde=(\w+)/)[1],query,start:frames.length,segments};
  for(const [n,first,last] of segments){
    for(let j=0;j<n;j++){
      const t=j/(n-1), u=(last-first)/(n-1)>2.8 ? t*.76+t*t*.24 : t;
      frames.push({take,step:Math.round(2*(first+(last-first)*u))});
    }
  }
  take.end=frames.length; takes.push(take);
}
