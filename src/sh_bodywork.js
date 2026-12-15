import { MONDE } from './monde.js';

// Le maillage du coupé et les voitures tracées au rayon emploient les
// mêmes cotes, avant raccourcissement. Aucun calcul sur les voitures intactes.
export const FOLDS = `
uniform vec4 uRail;
uniform vec4 uPleat;
uniform vec2 uRoofTilt;
// Écrasement et pente du pavillon dans les deux axes de la caisse.
// La ligne d'inflexion relie les montants. La ceinture reste à sa place.
vec3 roofFold(vec3 p) {
  vec2 axis = vec2(0.35 + 0.26*uRoofTilt.x,1.);
  float t = dot(p.xz,axis) + 0.27 - uRoofTilt.y*.44;
  float ridge = max(0.,1.-abs(t)*2.9);
  vec2 tilt = uRoofTilt*vec2(.23,.105);
  float k = min(.24,uCrush2.x)/.46;
  return k * vec3(.92 + dot(tilt,p.xz) - .16*ridge*ridge,
                   tilt + .928*sign(t)*ridge*axis);
}
float panelDepth(float x, float peak, float bias) {
  return peak * (1.0 - abs(bias)*0.5 + bias*clamp(x * 0.61,-0.5,0.5));
}
// La ceinture de caisse suit le longeron. La zone de pli est située
// derrière le phare, avec une seconde arête au-dessus du passage de roue.
vec3 railBend(vec3 p) {
  bool front = p.z>0.0;
  vec2 rail = front ? uRail.xy : uRail.zw;
  float tilt = rail.y-rail.x;
  float tip = rail.x+tilt*clamp(.5+p.x*.61,0.,1.);
  float k = front ? .77 : 1.28;
  float z = clamp((abs(p.z)-(front?1.02:1.58))*k,0.,1.);
  float q = z-.49+p.x*tilt*.55;
  float arch = max(0.,1.-abs(q)*3.2);
  float h = .53*smoothstep(.40,.76,p.y);
  float slope = -3.2*sign(q)*step(.0001,arch)*h*abs(tip);
  float dx = tilt*.61*step(abs(p.x),.81967)*(z*z+sign(tip)*arch*h) + slope*.55*tilt;
  return vec3(tip*z*z+abs(tip)*arch*h, dx, (tip*2.*z+slope)*k*sign(p.z)*step(z,.99999));
}
// L'aile s'ouvre au-dessus de la roue, puis se replie vers le phare.
// Les deux arêtes ont des pentes distinctes. Retourne le relief et ses
// dérivées selon la hauteur et la longueur de la voiture.
vec3 wingFold(vec3 p, float force) {
  if (force < .004 || abs(p.x)<.55 || p.y<.27) return vec3(0.);
  bool front = p.z>0.;
  float zScale = front ? 1. : 1.65;
  float z = (abs(p.z)-(front ? 1.10 : 1.68))*zScale;
  float bias = front ? uCrush.z : uCrush.w;
  float lateral = p.x*(.057*bias+.075*(uCrush2.w-.5));
  float y = p.y-.62;
  vec2 slope = vec2(-.43,.24);
  vec2 rate = vec2(3.14,4.6);
  vec2 d = (z-vec2(.45,.79)+y*slope+lateral+force*.061)*rate;
  vec2 rib = max(vec2(0.), 1.-abs(d));
  float k = smoothstep(.55,.85,abs(p.x))*smoothstep(.27,.57,p.y)
            * (1.-smoothstep(.83,1.09,p.y))*smoothstep(.0,.26,z);
  vec2 h = min(.079,.16*force)*k*vec2(1.,-.66*smoothstep(.09,.43,force));
  vec2 gradient = -2.*h*sign(d)*rate*rib;
  return vec3(dot(h,rib*rib), dot(gradient,slope), (gradient.x+gradient.y)*zScale*sign(p.z));
}
// Deux nervures obliques et une lèvre enfoncée. La seconde nervure ne
// se forme qu'après écrasement de la première. Pentes selon x et z.
vec3 foldProfile(vec3 p) {
  bool front = p.z > 0.0;
  float strength = front ? uCrush2.y : uCrush2.z;
  if (strength < 0.004 || p.y < 0.60 || abs(p.z) < 1.08) return vec3(0.0);
  float bias = front ? uCrush.z : uCrush.w;
  float oblique = bias*0.19 + 0.08*(uCrush2.w-0.5);
  float across = p.x * oblique;
  float scale = front ? 1.0 : 1.57;
  float z = (abs(p.z) - (front ? 1.13 : 1.64)) * scale;
  float axis = 0.53 - 0.105*strength - across + 0.05*abs(p.x);
  vec2 ridgeOffsets = vec2(z-axis, z-axis-0.42 + 1.5*across);
  vec2 slope = vec2(2.50,3.54);
  vec2 q = ridgeOffsets*slope;
  vec2 distanceToPeak = sqrt(q*q+vec2(0.004));
  vec2 rise = max(vec2(0.0), 1.0-distanceToPeak);
  vec2 amplitude = vec2(0.208,0.105*smoothstep(0.25,0.85,strength));
  float k = strength * (front ? 1.0 : 0.71) * panelDepth(p.x,1.0,bias)
    * (1.0-smoothstep(0.68,0.98,abs(p.x))) * smoothstep(0.60,0.86,p.y);
  float lip = clamp((z-.92)/.26,0.,1.);
  vec2 gradient = -2.*amplitude*rise*slope*q/distanceToPeak;
  float dx = dot(gradient,oblique*vec2(1.,2.5)-.05*sign(p.x));
  float dz = gradient.x+gradient.y-(.054*6./.26)*lip*(1.-lip);
  return k*vec3(dot(amplitude,rise*rise)-.054*lip*lip*(3.-2.*lip),dx,sign(p.z)*scale*dz);
}
`;

// On ne compile la partie humide qu'à Neon Bay et sur les quais.
const humide = MONDE.id === 'neon' || MONDE.id === 'port';
const filmEau = humide ? `
// Même source et même origine que le sol, y compris dans les virages.
// Le rebond reste doux au passage sous une lampe et s'éteint au loin.
vec3 roadBounce(vec3 offset, float y, vec3 normal) {
  if (uQ < 0.5 || gPx > 0.065) return vec3(0.0);
  vec2 tangent = vec2(sin(uCarRoad.z),cos(uCarRoad.z));
  vec2 sd = uCarRoad.xy + vec2(dot(offset.xz,tangent),dot(offset.xz,vec2(tangent.y,-tangent.x)));
  vec3 direct = eclairage(sd.x,sd.y,y,normal,uCarRoad.z);
  return (0.38 - 0.38*smoothstep(0.020,0.065,gPx)) * direct / (1.0 + 1.32*direct);
}

// Les gouttes adhèrent à la surface au repos. Une lentille a un bord
// sombre et un point de lumière du côté opposé, sous le ménisque.
vec3 waterBeads(vec3 col, vec3 p, vec3 n, vec3 sky, vec3 light, float finish) {
  if (uQ < 0.5 || gPx > 0.010 || finish < 0.04) return col;
  vec2 uv = abs(n.x) > 0.56 ? p.zy : (abs(n.y) > 0.68 ? p.xz : p.xy);
  vec2 cell = uv * 39.0;
  vec3 h = hash32(floor(cell));
  vec2 q = (fract(cell) - .5) - .54*(h.xy-.5);
  q.y *= .84 + .16*abs(n.y);
  float radius = .088 + .101*h.z;
  float aa = max(.018, gPx*21.);
  float dist = length(q);
  float mask = (1.-smoothstep(radius-aa,radius+aa,dist))*smoothstep(.27,.62,h.z);
  mask *= finish * (1.-smoothstep(.0025,.010,gPx));
  float edge = smoothstep(.45*radius,radius+aa,dist);
  float spot = 1.-smoothstep(.018,.059+aa,length(q+radius*vec2(.30,.50)));
  vec3 glint = min(sky,vec3(.70))*.40 + light*.41 + vec3(.058,.070,.088);
  return col*(1.-mask*(.09+.38*edge)) + glint*mask*(spot+.32*edge);
}
` : `
vec3 roadBounce(vec3 offset, float y, vec3 normal) { return vec3(0.0); }
vec3 waterBeads(vec3 col, vec3 p, vec3 n, vec3 sky, vec3 light, float finish) { return col; }
`;

// Entrées dans le repère de la tôle au repos, pour que les marques
// accompagnent les panneaux pendant l'impact, puis pendant les tonneaux.
export const SURFACES = `
uniform vec4 uPanes;     // pare-brise, lunette, flanc gauche et flanc droit
uniform vec4 uFracture;  // abscisse de la première fissure de chaque face
uniform vec4 uRub;       // trace de contact xyz, charge
uniform vec4 uPigment;   // couleur de l'autre véhicule, glissement
${filmEau}

// Projection des rampes de la rue dans le vernis. Une arête tourne et
// cesse de voir la source, même si elle est encore face à la caméra.
vec3 streetCoat(vec3 r,vec3 n,float ndv,float y){
  ${humide?`
  if(gPx>.069)return vec3(0.);
  vec3 axis=vec3(cos(uCarRoad.z),0.,-sin(uCarRoad.z));
  float lateral=dot(r,axis);
  float rim=1.-clamp(ndv,.0,1.);
  float sharp=1.-smoothstep(.03,.069,gPx);
  ${MONDE.id==='neon'?`
  float reach=max(.7,13.7+uCarRoad.y);
  float height=y+reach*r.y/max(.16,-lateral);
  float line=1./(1.+abs(height-3.45)*4.);
  float face=smoothstep(.04,.69,-lateral);
  float grade=1.-smoothstep(4.,22.,reach);
  float spec=face*line*(.125+rim*rim*1.85);
  float edge=smoothstep(.03,.82,-dot(n,axis))*rim*rim*.22;
  return vec3(1.,.059,.255)*(spec+edge)*grade*sharp;`:`
  float band=1.-smoothstep(.006,.138,abs(r.y-.24));
  float sky=smoothstep(.07,.39,r.y);
  return (vec3(.22,.255,.281)*sky+vec3(.88,.66,.40)*band)*
    (.069+.38*rim*rim)*sharp*(.39+.61*abs(lateral));`}
  `:'return vec3(0.);'}
}

vec3 paintTransfer(vec3 col, vec3 p, vec3 light, vec3 sky) {
  if (uRub.w <= 0.05) return col;
  bool side = abs(uRub.x)>0.64 && abs(uRub.z)<2.18;
  bool top = uRub.y>0.91 && !side && abs(uRub.z)<2.22;
  vec3 d = p-uRub.xyz;
  float along = (side || top) ? d.z : d.x;
  float depth = top ? d.y : (side ? d.x : d.z);
  float reach = 0.27+0.26*uRub.w+0.28*uPigment.w;
  float transverse = (top ? d.x : d.y) + along*(0.12*uCrush2.w-0.06);
  vec3 q = vec3(along/reach, transverse/(0.11+uRub.w*0.095), depth/0.48);
  float f = dot(q,q);
  if (f >= 1.0) return col;
  float a = (1.0-smoothstep(0.12,1.0,f))*min(1.0,uRub.w*1.42);
  vec2 uv = vec2(along,transverse);
  float drag = vnoise(uv*vec2(3.5,39.0)+uCrush2.w*14.0);
  float fleck = vnoise(uv*vec2(14.0,144.0));
  float cut = smoothstep(0.54,0.79,drag*0.52+fleck*0.48) * (1.0-smoothstep(0.004,0.030,gPx));
  vec3 metal = vec3(0.28,0.29,0.30)*light + sky*0.23;
  col = mix(col, uPigment.rgb*light*0.93+col*0.10, a*smoothstep(0.24,0.64,drag)*0.82);
  col = mix(col,metal,a*cut*0.88);
  if (uQ < .5 || gPx > .026) return col;
  // Trois stries inégales dans la zone de pression. Un trait sombre
  // d'apprêt et la petite lèvre de tôle qui accroche le ciel se touchent.
  float s = transverse + .017*(drag-.5) + along*along*(uCrush2.w-.5)*.087;
  float line = s + .041;
  if (abs(s-.012) < abs(line)) line = s-.012;
  if (abs(s-.037-.026*along) < abs(line)) line = s-.037-.026*along;
  float chip = smoothstep(.18,.66,drag*.6+fleck*.4)*a*(1.-smoothstep(.006,.026,gPx));
  col *= 1.0 - .78*chip*trait(line+.005,.0045);
  return mix(col, metal*1.36+min(sky,vec3(1.3))*.17, chip*trait(line,.0032));
}

// Une optique arrachée conserve quelques dents de plastique rouge et
// le bol chromé. Le joint reste sombre même si le soleil est dans l'axe.
vec3 crackedTail(vec2 uv, vec3 light, vec3 reflection) {
  float r=length(uv);
  float angle = atan(uv.y,uv.x+.00001);
  float k = angle*(13./6.283185)+uCrush2.w+2.0;
  float edge = .43+.39*hash11(mod(floor(k),13.)+uCrush2.w)+.14*(fract(k)-.5);
  float lip = trait((r-edge)*.08,.0025);
  vec3 shell = vec3(.21,.009,.005)*light + vec3(.042,.008,.006)*reflection;
  vec3 bowl = vec3(.021,.022,.025)*light + min(reflection,vec3(1.3))*(.07+.16*trait((r-.41)*.08,.009));
  return mix(bowl,shell,bord((r-edge)*.08)) + min(reflection,vec3(1.3))*lip*.21;
}

// Rainures transversales en V, attachées à la bande de roulement.
// L'angle est celui de la roue et non du véhicule. Les détails se fondent
// à grande vitesse pour que la sculpture ne tourne jamais à l'envers.
float treadBlocks(float across,float angle,float radius) {
  if (uQ < .5 || radius < .305 || gPx > .026) return 1.0;
  float k = angle*(42./6.283185)+across*11.6;
  float groove = (fract(k)-.5)*.049;
  float amount = smoothstep(.305,.332,radius) * (1.-smoothstep(.007,.026,gPx));
  amount *= 1.-smoothstep(1.,10.,abs(uCarState.z));
  return 1. + amount * (.26*trait(groove-.005,.0024)-.70*trait(groove,.0038));
}

vec3 brokenReflector(vec2 p, vec3 light, vec3 reflection) {
  float chip = vnoise(p*69.0);
  return vec3(0.028,0.031,0.037)*light*(0.5+chip)
       + reflection*0.31*smoothstep(0.61,0.82,chip);
}

// À l'avant, le film feuilleté retient les éclats. Le vitrage latéral
// tombe par plaques et conserve une bordure irrégulière dans le joint.
float brokenPane(vec3 p, vec2 uv, bool side, bool front, float seed, out float hole) {
  int face = side ? (p.x<0.0 ? 2 : 3) : (front ? 0 : 1);
  float load = uPanes[face];
  hole = 0.0;
  if (load < 0.10) return 0.0;
  float damage = smoothstep(0.14,0.65,load);
  seed += uCrush2.w + float(face)*0.319;
  if (!side) {
    uv.x -= uFracture[face];
    float white = verreBrise(uv,seed,hole);
    hole *= front ? 0.0 : smoothstep(0.72,1.24,load);
    return white*damage;
  }
  float dist = abs(p.z-uFracture[face]);
  float area = 1.0-smoothstep(0.52,1.34,dist-0.48*load);
  if (area<0.01) return 0.0;
  float crack = verrePile(uv,seed,hole);
  float lip = 0.946 + 0.055*vnoise(vec2(p.z*71.0,seed));
  float gone = smoothstep(0.80,1.12,load)*smoothstep(lip-0.012,lip+0.008,p.y);
  hole = max(hole*smoothstep(0.34,0.85,load),gone)*area;
  return crack*damage*area;
}
`;
