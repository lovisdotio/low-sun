// Durations are output frames (30 Hz). Source ranges are inclusive telemetry
// samples at 60 Hz. Interpolation chooses genuine integer 120 Hz physics ticks.
const clips=[
  [0, 'cote',  'demo=1&s0=550',[
    [45,304,392], [60,394,583]
  ]],
  [1, 'port',  'mode=carrefour&niveau=2&nbot=2.65&tout=1',[
    [30,579,637], [54,639,761], [36,838,912]
  ]],
  [2, 'canyon','demo=1&s0=707',[
    [24,342,388], [55,390,577], [40,616,690], [31,720,780]
  ]],
  [6, 'neon',  'mode=carrefour&niveau=6&nbot=vise&tout=1',[
    [21,604,644], [59,646,850], [40,902,1026]
  ]],
  [3, 'polder','mode=carrefour&niveau=8&nbot=vise&tout=1',[
    [24,692,738], [85,740,939], [26,1119,1174]
  ]],
  [4, 'neon',  'demo=1&s0=3400',[
    [18,360,394], [45,395,531], [42,616,700]
  ]],
  [5, 'cote',  'mode=carrefour&niveau=1&nbot=1.2&tout=1',[
    [30,605,663], [54,665,811], [38,893,1003], [43,1022,1173]
  ]]
];
export const fps=30,frames=[],takes=[];
for(const [id,world,params,segments] of clips){
  const query='filmTake=1&hud=0&scale=1&dpr=1&q=high&radio=0&voix=0&monde='+world+'&'+params;
  const take={id,world,query,start:frames.length,segments};
  for(const [n,first,last] of segments){
    for(let j=0;j<n;j++){
      const t=j/(n-1);
      // ease out of the longest time stretches into the next angle
      const u=(last-first)/(n-1)>2.8 ? t*.76+t*t*.24 : t;
      const step=Math.round(2*(first+(last-first)*u));
      frames.push({take,step});
    }
  }
  take.end=frames.length;
  takes.push(take);
}
if(frames.length!==900)throw Error('Unexpected edit length');
