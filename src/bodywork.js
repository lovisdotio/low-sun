// Mémoire visuelle des impacts. Une remise en état crée un nouveau dm.
// Ni la géométrie de contact ni la séquence aléatoire des accidents ne la lisent.
const skins = new WeakMap();
const dents = new WeakMap();
// Seule la partie fraîche du pli se met en place. Les marques du premier
// choc restent fixes quand un autre véhicule percute la même portière.
function depthAt(f, t) {
  const q = clip(1 - (t - f.t) / 0.074, 0, 1);
  return f.depth - f.lag*q*q;
}
function rememberDent(d, t, slope) {
  let f = dents.get(d);
  if (!f) {
    f = { depth:0, t, lag:0, slope };
    dents.set(d, f);
  }
  if (d.w <= f.depth) return;
  if (d.w > f.depth * 1.7) f.slope = slope;
  f.lag = (d.w - depthAt(f,t)) * 0.32;
  f.depth = d.w;
  f.t = t;
}
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const zero = new Float32Array(4);

function travel(s, i, t) {
  const q = Math.max(0, 1 - (t - s.start[i]) / 0.065);
  return s.depth[i] - s.lag[i] * q * q;
}

function railAt(s, i, distance) {
  return s.depth[i] > 0 ? s.rail[i] * distance / s.depth[i] : 0;
}

function corner(s, i, target, t, lift) {
  if (target <= s.depth[i]) return;
  // La plus grande part cède au premier contact. Le pli se referme ensuite,
  // y compris au ralenti, sans effacer le pli du contact précédent.
  if (Math.abs(lift)>Math.abs(s.rail[i])) s.rail[i]=lift;
  s.lag[i] = (target - travel(s, i, t)) * 0.36;
  s.start[i] = t;
  s.depth[i] = target;
}

function pane(s, i, load, at) {
  if (load < 0.18) return;
  if (!s.glass[i]) s.origin[i] = at;
  s.glass[i] = Math.min(1.5, Math.max(s.glass[i], load) + 0.10 * Math.min(s.glass[i], load));
}

export function recordImpact(b, t, x, y, z, nx, ny, nz, energy, severity, paint, roofBefore = b.dm.roof) {
  if (severity < 2.5) return;
  const dm = b.dm;
  let s = skins.get(dm);
  if (!s) {
    s = { rail: new Float32Array(4), bonnet: 0, roofX:0, roofZ:0, roofLoad:0, depth: new Float64Array(4), start: new Float64Array(4), lag: new Float64Array(4),
      glass: new Float32Array(4), origin: new Float32Array(4), mark: new Float32Array(4),
      pigment: new Float32Array(4), seed: Math.abs(b.id * 0.618034 + x * 0.53 + z * 0.37) % 1 };
    skins.set(dm, s);
  }

  const load = Math.min(1.65, Math.sqrt(Math.max(0, energy) / 104000), severity / 15);
  const end = clip((Math.abs(z) - 1.04) / 0.96, 0, 1);
  const off = clip(x / 0.78, -1, 1);
  const slope = clip((z<0 ? -0.25 : 0.25) + 0.26*nz + 0.15*ny + 0.09*(s.seed-.5), -.56,.56);
  for (const d of dm.dents) {
    if ((x-d.x)**2 + (z-d.z)**2 + (y-d.y)**2 < 0.94) rememberDent(d,t,slope);
  }
  if (end > 0) {
    const rear = z < 0, i = rear ? 2 : 0;
    // Lors d'un chevauchement, l'impulsion est surtout verticale. Le bord
    // du panneau se replie même lorsque le longeron reste à sa longueur.
    const buckle = end * load * (0.11 + 0.075 * Math.abs(ny)) * (rear ? 0.74 : 1);
    const axial = Math.abs(nz) > 0.55 && z*nz < 0 ? (rear ? dm.rear : dm.front) : 0;
    const depth = Math.max(axial, buckle);
    const lift = clip((ny*0.135-0.025) * end * load, -0.158, 0.188);
    const l=1-0.79*Math.max(0,off), r=1+0.79*Math.min(0,off);
    corner(s, i, depth*l, t, lift*l);
    corner(s, i+1, depth*r, t, lift*r);
  }
  // Le solveur regroupe les appuis hauts. Visuellement une charge portée
  // par le capot ou la malle ne doit pas aplatir le pavillon.
  if (Math.abs(ny)>0.7 && y>0.90) {
    if (z>1.27 || z< -1.94) s.bonnet += Math.max(0,dm.roof-roofBefore);
    else {
      s.bonnet=0;
      const w = load / Math.max(.001,s.roofLoad + load);
      s.roofX += (off-s.roofX)*w;
      s.roofZ += (clip(z,-1,1)-s.roofZ)*w;
      s.roofLoad += load;
    }
  }
  if (severity > 7) {
    // Un vitrage par face. Les impacts opposés ne déplacent pas le centre
    // des premières fissures dans les coordonnées de la voiture.
    const k = Math.max(load, Math.min(0.56, severity/32));
    const side = Math.min(1, Math.abs(nx) + 0.65 * Math.abs(x));
    const high = clip((y-0.75)*2.7, 0, 1);
    const lateral = k * (0.43 + 0.57*side + high*0.28) * (1-0.42*end);
    pane(s, 0, k * clip(0.58+z*0.48,0,1), off * 0.54);
    pane(s, 1, k * clip(0.48-z*0.41,0,1), off * 0.54);
    pane(s, 2, lateral * clip(0.44-off,0,1), clip(z,-1.02,0.54));
    pane(s, 3, lateral * clip(0.44+off,0,1), clip(z,-1.02,0.54));
  }
  // Dépôt de l'autre peinture sur la surface frottée. Les enfoncements
  // mécaniques gardent leurs quatre centres indépendants de cette trace.
  if (paint?.length >= 3 && load > s.mark[3]) {
    s.mark[0]=x; s.mark[1]=clip(y,0.38,1.18); s.mark[2]=z; s.mark[3]=load;
    s.pigment[0]=paint[0]; s.pigment[1]=paint[1]; s.pigment[2]=paint[2];
    s.pigment[3]=Math.abs(nx) + 0.48 * Math.abs(ny);
  }
}

export function roofContact(dm) {
  const s=skins.get(dm);
  if (s) s.bonnet=0;
}
export function rearLights(dm) {
  const s=skins.get(dm);
  return s ? dm.lamps | (s.depth[2]>0.11 ? 1 : 0) | (s.depth[3]>0.11 ? 2 : 0) : dm.lamps;
}

// o est le tampon d'uniformes temporaire de Crash.damageOf, jamais le corps.
function shapeAt(b, o, t) {
  const s=skins.get(b.dm);
  let l=0, r=0, bl=0, br=0;
  if (s) {
    l=travel(s,0,t); r=travel(s,1,t); bl=travel(s,2,t); br=travel(s,3,t);
    const front=Math.max(l,r), rear=Math.max(bl,br);
    if (front>0) {
      o.crush[0]=front; o.crush[2]=(r-l)/front;
      o.crush2[1]=Math.min(1,front/0.32);
    }
    if (rear>0) {
      o.crush[1]=rear; o.crush[3]=(br-bl)/rear;
      o.crush2[2]=Math.min(1,rear/0.23);
    }
  }
  o.crush2[0]=Math.max(0,b.dm.roof-(s ? s.bonnet : 0));
  o.crush2[3]=s ? s.seed : 0;
  let roofX=s ? s.roofX : 0, roofZ=s ? s.roofZ : 0, high=0;
  const angles = o.angles || (o.angles = new Float32Array(4));
  for (let i=0;i<4;++i) {
    const d=b.dm.dents[i];
    if (!d) { angles[i]=0; continue; }
    const f=dents.get(d);
    if (f && f.depth===d.w) o.dents[i*4+3]=depthAt(f,t);
    angles[i]=f ? f.slope : d.z<0 ? -.31 : .26;
    if (d.y>1 && d.w>high && (!s || !s.roofLoad)) {
      high=d.w; roofX=clip(d.x/.68,-1,1); roofZ=clip(d.z,-1,1);
    }
  }
  o.roofX=roofX; o.roofZ=roofZ;
  o.rail ??= new Float32Array(4);
  if (s) {
    o.rail[0]=railAt(s,0,l); o.rail[1]=railAt(s,1,r);
    o.rail[2]=railAt(s,2,bl); o.rail[3]=railAt(s,3,br);
  } else o.rail.fill(0);
  o.broken=(l>.153?1:0)+(r>.153?2:0);
  return s;
}

function setShape(prog,o){
  prog.set('uPleat',o.angles);
  prog.set('uRoofTilt',o.roofX,o.roofZ);
  prog.set('uRail',o.rail);
}

export function bodyUniforms(prog,b,o,t){
  const s=shapeAt(b,o,t);
  setShape(prog,o);
  o.flags2[3]=o.broken;
  o.flags[2]=rearLights(b.dm);
  const g=s ? s.glass : zero;
  // Le contact avec le sol peut aussi écraser le pavillon.
  const roof=clip((o.crush2[0]-0.05)*5.5,0,1.2);
  const fallback=b.dm.glass && !g[0]&&!g[1]&&!g[2]&&!g[3] ? b.dm.glass*0.41 : 0;
  const k=Math.max(roof,fallback);
  prog.set('uPanes',Math.max(g[0],k),Math.max(g[1],k),Math.max(g[2],k),Math.max(g[3],k));
  prog.set('uFracture',s ? s.origin : zero);
  prog.set('uRub',s ? s.mark : zero);
  prog.set('uPigment',s ? s.pigment : zero);
}

// Au détachement, copier les valeurs dans le repère de la tôle au repos.
// Aucun lien vers la voiture vivante. Les chocs suivants, y compris une
// remise en état, n'ont plus de prise sur les pièces déjà en vol.
export function freezePanel(b,kind,idx,hero,t){
  if(kind<2 || kind>5)return null;
  const dm=b.dm,rear=kind===3 || (kind===5 && idx===1);
  const bias=rear?dm.rBias:dm.fBias,depth=rear?dm.rear:dm.front;
  const side=idx?1:-1;
  let amount=clip(depth/(rear ? .27 : .44),0,1), pos=bias*.48, slope=bias*.25;
  if(kind===4){
    amount=0;
    for(const d of dm.dents){
      if(side*d.x<.46 || Math.abs(d.z)>1.2 || d.w/.31<=amount)continue;
      amount=Math.min(1,d.w/.31);
      pos=clip(d.z,-.46,.46);
      slope=dents.get(d)?.slope ?? .23;
    }
  }
  const o={amount,pos,slope,side:kind===4?side:rear?-1:1};
  if(!hero)return o;
  o.crush=[dm.front,dm.rear,dm.fBias,dm.rBias];
  o.crush2=[dm.roof,dm.hood,dm.trunk,0];
  o.dents=new Float32Array(16);
  o.spread=new Float32Array([1,1,1,1]);
  for(let i=0;i<dm.dents.length && i<4;i++){
    const d=dm.dents[i];
    o.dents.set([d.x,d.y,d.z,d.w],i*4); o.spread[i]=1/d.r;
  }
  const s=shapeAt(b,o,t);
  o.mark=s?s.mark.slice():zero;
  o.pigment=s?s.pigment.slice():zero;
  o.hits=[0,4,8,12].map(j=>o.dents.subarray(j,j+4));
  return o;
}

export function detachedUniforms(pr,o){
  if(!o?.hits){ pr.set('uDmgOn',0); return; }
  pr.set('uDmgOn',1);
  setShape(pr,o);
  pr.set('uDmgA',o.hits[0]); pr.set('uDmgB',o.hits[1]);
  pr.set('uDmgC',o.hits[2]); pr.set('uDmgD',o.hits[3]);
  pr.set('uDmgR',o.spread);
  pr.set('uCrush',o.crush); pr.set('uCrush2',o.crush2);
  pr.set('uRub',o.mark); pr.set('uPigment',o.pigment);
  pr.set('uCage2',0,0,1,0);
  // Le pare-chocs arraché n'est plus masqué ni suspendu à sa fixation.
  pr.set('uCrashC',zero); pr.set('uCrashD',zero);
}
