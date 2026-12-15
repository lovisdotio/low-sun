// Lumière de la scène, mise au point au choc et restitution des détails.
import { HEAD, PHONE_AA } from './sh_common.js';
// >>> MONDES
import { adaptePost } from './sh_mondes.js';
// <<< MONDES
// >>> ENV-B étalonnage et atmosphère par monde : chaque monde reçoit la même chaîne que la côte d'origine
// (voile du soleil, halo, brume en profondeur, halation, virage des ombres et des hautes
// lumières, noirs relevés et vignette), réglée sur son ambiance. Valeurs figées dans le GLSL : rien de plus à envoyer par image.
import { MONDE } from './monde.js';
const V = a => 'vec3(' + a.map(x => x.toFixed(4)).join(', ') + ')';
const F = x => x.toFixed(5);
const mobile = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const taking = typeof location !== 'undefined' && new URLSearchParams(location.search).get('filmTake') === '1';
const apertureSamples = mobile ? 5 : taking ? 12 : 7;
// wb : balance ; exp : exposition ; sat, curve : saturation, courbe en S ; lift, liftC : noirs (gain, couleur ajoutée) ;
// sh, hi : virage des ombres et des hautes lumières ; hz : couleur de la brume (unités de la scène), hzD : densité /m, hzS : renfort
// vers le soleil ; veil : voile du soleil (large, serré) ; bloom : gain du halo ; strk : traînées horizontales (force, teinte) ;
// hal : halation rouge ; vig : vignettage.
const PM_BASE = { wb: [1.15, 1.0, 0.81], exp: 1, sat: 1.17, curve: 0.30, lift: 0.982, liftC: [0.016, 0.016, 0.018], sh: [1, 1, 1], hi: [1.035, 1.0, 0.925],
  hz: [0, 0, 0], hzD: 0, hzS: 0, hzSky: 0, hor: 0, veil: [0.035, 0.11], bloom: 1, strk: 0, strkC: [1, 1, 1], hal: 0, vig: 0.15 };
const PM_MONDES = {
  // Côte, soleil bas. Conserver du détail sous les palmes et dans les parties à contre-jour.
  cote: { wb: [1.091, 1.012, .916], exp: 1.075, sat: 1.15, mid: .921, curve: .36, sh: [.88, .998, 1.09], lift: .978, liftC: [.019, .020, .022], veil: [.014, .084], bloom: .79,
    hz: [0.55, 0.40, 0.24], hzD: 0.00083, hzS: 1.44, hzSky: 0.0, strk: 0.10, strkC: [1.0, 0.75, 0.45], hal: 0.10, vig: 0.17 },
  // Neon Bay. Distinguer le bleu des tours, le rose des enseignes et les lampes au sodium.
  neon: { wb: [1.086, 1.002, 1.02], exp: 1.085, sat: 1.13, curve: .275, lift: .975, liftC: [.012, .016, .021], sh: [.975, 1., 1.066], hi: [1.055, .995, .95], mid: .817,
    hz: [.016, .029, .052], hzD: 0.00235, hzS: 0, hzSky: 0.08, veil: [0, 0], bloom: 1.56, strk: 0.33, strkC: [0.55, 0.75, 1.0], hal: 0.24, vig: 0.22 },
  // Port. Pénombre acier et fin du jour dans les reflets du métal.
  port: { wb: [1.035, 1, 1.032], exp: 1.076, sat: 1.03, curve: .491, lift: .976, liftC: [.016, .018, .021], sh: [.942, .997, 1.02], hi: [1.05, 1, .91], mid: .921,
    hz: [.169,.176,.213], hzD: .0012, hzS: 1.52, hor: 0.20, hzSky: 0.0, veil: [.017,.10], bloom: 1.07, strk: .17, strkC: [1.0, 0.70, 0.40], hal: 0.18, vig: 0.20 },
  // coucher sur la mesa : poussière ocre en suspension, soleil qui embrase, ombres brunes
  canyon: { wb: [1.018, 1.032, 1.057], exp: 1.083, sat: 1.038, curve: .30, lift: .973, liftC: [.023, .021, .022], sh: [.84, .995, 1.14], hi: [1.029, 1, .963], mid: .925,
    hz: [0.39, 0.31, 0.26], hzD: 0.00098, hzS: 1.3, hzSky: 0.0, veil: [.023, .108], bloom: 1.09, strk: 0.12, strkC: [1.0, 0.70, 0.40], hal: 0.12, vig: 0.19 },
};
const PM = Object.assign({}, PM_BASE, PM_MONDES[MONDE.id] || (MONDE.nuit
  ? { veil: [0, 0], bloom: 1.6, strk: 0.40, strkC: [0.8, 0.8, 1.0], hal: 0.25, vig: 0.24, lift: 0.965, liftC: [0.016, 0.014, 0.030], sh: [0.9, 0.97, 1.12] }
  : { wb: [1.18, 1.0, 0.80], veil: [0.065, 0.24], bloom: 1.16, lift: 0.962, liftC: [0.032, 0.030, 0.032], hz: [0.45, 0.40, 0.34], hzD: 0.0018, hzS: 2.0, strk: 0.08, strkC: [1, 0.8, 0.55], hal: 0.08, vig: 0.18 }));
// <<< ENV-B

export const FS_VS = HEAD + `
out vec2 vUv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const CODEC = `
uniform float uLdr;
vec3 dec(vec3 c){ return uLdr > 0.5 ? c * c * 16.0 : c; }
vec3 encB(vec3 c){ return uLdr > 0.5 ? sqrt(min(c * 0.0625, 1.0)) : c; }
`;

// Réduction. Au premier passage, ne garde que les fortes lumières.
export const DOWN_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uFirst;
out vec4 o;
void main(){
  vec3 a = dec(texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb);
  vec3 b = dec(texture(uTex, vUv + uTexel * vec2(1.0, -1.0)).rgb);
  vec3 c = dec(texture(uTex, vUv + uTexel * vec2(-1.0, 1.0)).rgb);
  vec3 d = dec(texture(uTex, vUv + uTexel * vec2(1.0, 1.0)).rgb);
  vec3 s;
  if (uFirst > 0.5) {
    // moyenne pondérée : évite les points blancs qui clignotent
    float wa = 1.0 / (1.0 + max(a.r, max(a.g, a.b))), wb = 1.0 / (1.0 + max(b.r, max(b.g, b.b)));
    float wc = 1.0 / (1.0 + max(c.r, max(c.g, c.b))), wd = 1.0 / (1.0 + max(d.r, max(d.g, d.b)));
    s = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);
    float l = max(s.r, max(s.g, s.b));
    s *= smoothstep(1.3, 4.0, l);
    s = min(s, vec3(48.0));
  } else {
    s = (a + b + c + d) * 0.25;
  }
  o = vec4(encB(s), 1.0);
}
`;

export const COMPOSITE_FS = HEAD + CODEC + `
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uMedium;
uniform sampler2D uDiffuse;
uniform sampler2D uWide;
uniform vec2 uVP;          // point de fuite, en uv
uniform float uBlur;
uniform vec3 uSunUv;       // position du soleil en uv, visibilité
uniform float uAspect;
uniform float uExposure;
uniform float uBloomK;
uniform float uRays;
uniform float uTime;
// >>> PROFONDEUR de champ des plans de crash
uniform highp sampler2D uDepth;
uniform vec3 uDof;         // distance de mise au point (m), ouverture (0 : tout est net), rayon maximal du flou (en hauteur d'image)
float zLin(vec2 uv){ float d = texture(uDepth, uv).r * 2.0 - 1.0; return 20800.0 / (26000.4 - d * 25999.6); }
float cocDe(float z){ return min(uDof.z, uDof.y * abs(z - uDof.x) / (z * uDof.x)); }
void addFocusSample(vec2 uv, vec2 offset, float z0, inout vec3 acc, inout float ws) {
  vec2 q = uv + offset * vec2(1. / uAspect, 1.);
  float zs = zLin(q);
  // Le premier plan net ne bave pas sur le fond.
  float w = zs >= z0 - 0.15 ? 1.0 : clamp(cocDe(zs) / max(length(offset), 1e-4), 0.0, 1.0);
  acc += dec(texture(uScene, q).rgb) * w;
  ws += w;
}
// <<< PROFONDEUR
// >>> RÉALISME occlusion ambiante calculée à mi-résolution (AO_FS), lissée ici en respectant les bords (profondeur)
uniform float uAo;
uniform sampler2D uAoTex;
// Reconstruction bilatérale. La profondeur centrale sert aussi à la brume et à la mise au point.
vec4 aoLisse(vec2 uv,float z0){
  vec2 t=1.0/vec2(textureSize(uAoTex,0));
  float inv=1.0/(.043*z0+.05);
  float mass=2.0;
  vec4 c=texture(uAoTex,uv)*mass;
  for(int i=0;i<4;i++){
    vec2 stepUV = i < 2 ? vec2(t.x, 0.) : vec2(0., t.y);
    vec2 q = (i == 0 || i == 2) ? uv + stepUV : uv - stepUV;
    float delta=(zLin(q)-z0)*inv;
    float w=1./(1.+delta*delta);
    c+=texture(uAoTex,q)*w;
    mass+=w;
  }
  return c/mass;
}
// <<< RÉALISME
out vec4 o;

vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main(){
  vec2 uv = vUv;
  vec4 c0 = texture(uScene, uv);
  vec3 col = dec(c0.rgb);
  // Le mouvement est lisible dans les marges. Limiter son étendue en pixels
  // réels évite les traînées de façade et le dédoublement des lignes blanches.
  float z0=zLin(uv);
  vec2 dir=uv-uVP;
  vec2 res=vec2(textureSize(uScene,0));
  float edge=smoothstep(.19,.72,length(dir*vec2(uAspect,1.)));
  float span=length(dir*res);
  float len=min(uBlur*c0.a*edge*span,min(9.,res.y*.010));
  if(len>.55){
    vec2 stepUV=dir*(len/max(span,1.));
    vec3 acc=col;
    float ws=1.;
    for(int i=1;i<=3;i++){
      vec4 s=texture(uScene,uv-stepUV*(float(i)*.30));
      float w=s.a*(.89-.19*float(i));
      acc+=dec(s.rgb)*w;
      ws+=w;
    }
    col=acc/ws;
  }
  // >>> PROFONDEUR de champ : comme une longue focale ouverte, le sujet est net, le fond et le premier plan fondent
  if (uDof.y > 0.0) {
    float c=cocDe(z0);
    if(c*res.y>1.05){
      vec3 acc=col;
      float ws=1.;
      // Mêmes points du disque, émis directement sans tableau local de vec2.
      ${Array.from({length:apertureSamples},(_,i)=>{
        const r=Math.sqrt((i+.5)/apertureSamples),a=i*2.399963;
        return 'addFocusSample(uv, vec2('+F(Math.cos(a)*r)+','+F(Math.sin(a)*r)+')*c, z0, acc, ws);';
      }).join('\n      ')}
      col = acc / ws;
    }
  }
  // <<< PROFONDEUR
  // >>> RÉALISME
  if (uAo > 0.0) { vec4 light = aoLisse(uv,z0);
    float a = light.r;
    vec3 change=(light.gba*255.0-128.0)/105.0;
    col=max(col+change*abs(change),vec3(0.0))*mix(1.0,a,0.85);
    if (uAo > 4.0) col = vec3(a * a) * 1.2; }      // ao=5 : affiche le terme seul
  // <<< RÉALISME
  // >>> ENV-B brume en profondeur éclairée par le soleil, halo renforcé, halation, traînées d'objectif
  vec3 wide=dec(texture(uWide,uv).rgb);
  vec3 blm=dec(texture(uBloom,uv).rgb)+.84*dec(texture(uMedium,uv).rgb)
          +.70*dec(texture(uDiffuse,uv).rgb)+.65*wide;
  { float zS = z0;
    float fogT = (1.0 - exp(-max(0.,zS-7.) * ${F(PM.hzD)})) * (zS > 20000.0 ? ${F(PM.hzSky)} : 1.0);
    vec2 sdh = (uv - uSunUv.xy) * vec2(uAspect, 1.0);
    float sunW = uSunUv.z * exp(-length(sdh) * 2.2);
    col += ${V(PM.hz)} * fogT * (1.0 + ${F(PM.hzS)} * sunW);
    // lueur d'horizon au bout de la route (là où la côte a son soleil)
    col += ${V(PM.hz)} * ${F(PM.hor)} * exp(-abs(uv.y - uVP.y) * 7.0) * exp(-abs(uv.x - uVP.x) * uAspect * 1.4); }
  col += blm * uBloomK * ${F(PM.bloom)};
  col += blm * vec3(1.0, 0.30, 0.10) * uBloomK * ${F(PM.hal * 3.0)};
  // Reflet court des enseignes dans le plan de netteté, sur le halo diffus.
  if(${F(PM.strk)}>.0){
    vec2 sx=vec2(.013/uAspect,0.);
    vec3 st=dec(texture(uDiffuse,uv-sx).rgb)+dec(texture(uDiffuse,uv+sx).rgb);
    col+=min(st,vec3(5.))*${V(PM.strkC)}*uBloomK*${F(PM.strk)};
  }
  vec2 toSun = uSunUv.xy - uv;
  float sr = length(toSun*vec2(uAspect,1.0));
  if(uSunUv.z>0.0){
    if(sr<1.1 && uRays>0.){
    vec3 rays=wide;
    for(int i=1;i<=3;i++)
      rays+=dec(texture(uWide,uv+toSun*(float(i)*.24)).rgb);
    col+=min(rays*.25,vec3(2.5))*uRays*(1.-smoothstep(.1,1.1,sr));
    }
    col+=vec3(1.,.86,.66)*(${F(PM.veil[0])}*exp(-sr*2.)+${F(PM.veil[1])}*exp(-sr*6.5));
  }

  // étalonnage : exposition, balance chaude, courbe de film, noirs relevés
  col *= uExposure * ${F(PM.exp)};      // ENV-B exposition par monde
  // >>> ENV-B balance, saturation, courbe, virage et noirs par monde (RÉALISME : 1.15, 1.0, 0.81 ; 1.17 ; 0.30 ; 0.982 et +0.016)
  col *= ${V(PM.wb)};
  col = aces(col);
  col = pow(col, vec3(1.0 / 2.2));
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, ${F(PM.sat)});
  col = mix(col, col * col * (3.0 - 2.0 * col), ${F(PM.curve)});
  col *= mix(${V(PM.sh)}, vec3(1.0), smoothstep(0.0, 0.45, l));
  col *= mix(vec3(1.0), ${V(PM.hi)}, smoothstep(0.45, 1.0, l));
  ${PM.mid ? `// Relever la matière des tons moyens sans décaler la teinte, conserver le pied de courbe.
  col *= pow(max(.084,l),${F(PM.mid-1)}) * (1. - .04*smoothstep(.54,1.,l));` : ''}
  col = col * ${F(PM.lift)} + ${V(PM.liftC)};
  // <<< ENV-B
  o = vec4(col, dot(col, vec3(0.299, 0.587, 0.114)));
}
`;

// Sur téléphone le dernier passage reconstruit aussi les contours obliques.
// Le canal alpha contient déjà la luminance de la scène après étalonnage.
const phoneEdges = `  float gain=clamp(.24*detail,-.018,.018)*(1.-smoothstep(.045,.20,contrast));
  col*=1.+clamp(gain/max(.09,center.a),-.13,.14);
  vec2 tangent=vec2(nw+ne-sw-se,ne+se-nw-sw);
  float span=max(abs(tangent.x),abs(tangent.y));
  if(contrast>max(.035,.085*hi) && span>.38*contrast){
    vec2 along=tangent*(uTexel/span);
    vec4 a=textureLod(uTex,uv-.64*along,0.);
    vec4 b=textureLod(uTex,uv+.64*along,0.);
    vec4 pair=(a+b)*.5;
    // Une ligne continue accepte un filtre plus long. Aux coins et sur les
    // reflets fins, rester sur les voisins proches pour ne pas étaler la couleur.
    vec4 p=textureLod(uTex,uv-1.58*along,0.);
    vec4 q=textureLod(uTex,uv+1.58*along,0.);
    float gap=max(abs(p.a-a.a),abs(q.a-b.a));
    float continuous=1.-smoothstep(.20,.72,gap/contrast);
    vec3 filtered=mix(pair.rgb,(p.rgb+q.rgb)*.5,.42*continuous);
    float edge=smoothstep(.38,1.06,span/contrast);
    col=mix(col,filtered,.88*edge);
  }`;

export const FINAL_FS = adaptePost(HEAD + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uTime;
uniform float uAspect;
out vec4 o;
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 uv = vUv;
  vec4 center=texture(uTex,uv);
  vec2 d=uTexel*.81;
  float nw=texture(uTex,uv-d).a, ne=texture(uTex,uv+vec2(d.x,-d.y)).a;
  float sw=texture(uTex,uv+vec2(-d.x,d.y)).a, se=texture(uTex,uv+d).a;
  float lo=min(min(nw,ne),min(sw,se)), hi=max(max(nw,ne),max(sw,se));
  float contrast=max(center.a,hi)-min(center.a,lo);
  vec3 col=center.rgb;
  // Faible contraste : restaurer le détail perdu à l'agrandissement.
  // Le gain reste commun aux trois canaux pour conserver la teinte du vernis.
  float detail=center.a-.25*(nw+ne+sw+se);
${PHONE_AA ? phoneEdges : `  float gain=clamp(.39*detail,-.026,.026)*(1.-smoothstep(.10,.36,contrast));
  col*=1.+clamp(gain/max(.09,center.a),-.17,.19);
  // Fort contraste : deux lectures le long d'une arête continue. Épargner
  // les fins motifs isolés comme les sigles, les jantes et les textes.
  if(contrast>max(.055,.115*hi)){
    vec2 tangent=vec2(nw+ne-sw-se,ne+se-nw-sw);
    float mag=max(abs(tangent.x),abs(tangent.y));
    float edge=smoothstep(.55,1.65,mag/contrast);
    vec2 stepUV=tangent*(.61/max(mag,.001))*uTexel;
    vec3 along=(texture(uTex,uv-stepUV).rgb+texture(uTex,uv+stepUV).rgb)*.5;
    col=mix(col,along,.68*edge);
  }`}
  vec2 c=(uv-.5)*vec2(uAspect,1.);
  col*=1.-${F(PM.vig)}*smoothstep(.30,1.25,dot(c,c));
  o = vec4(col, 1.0);
}
`);      // MONDES : pluie, neige, éclairs

// >>> RÉALISME occlusion ambiante à l'écran (façon « Alchemy AO ») : position et normale reconstruites depuis la profondeur,
// 8 échantillons sur un disque de 1,1 m, à mi-résolution, seulement en qualité haute.
export const AO_FS = HEAD + CODEC + `
in vec2 vUv;
uniform highp sampler2D uDepth;
uniform vec2 uTanXY;
uniform float uAo;
out vec4 o;
float zLin(vec2 uv){ float d = texture(uDepth, uv).r * 2.0 - 1.0; return 20800.0 / (26000.4 - d * 25999.6); }
vec3 vPosAt(vec2 q){ float z = zLin(q); return vec3((q * 2.0 - 1.0) * uTanXY * z, z); }
float ssao(vec2 uv){
  vec3 P = vPosAt(uv);
  if (P.z > 115.0) return 1.0;
  vec2 px = vec2(1.0) / vec2(textureSize(uDepth, 0));
  vec3 px1 = vPosAt(uv + vec2(px.x, 0.0)) - P, px2 = P - vPosAt(uv - vec2(px.x, 0.0));
  vec3 py1 = vPosAt(uv + vec2(0.0, px.y)) - P, py2 = P - vPosAt(uv - vec2(0.0, px.y));
  vec3 dx = abs(px1.z) < abs(px2.z) ? px1 : px2, dy = abs(py1.z) < abs(py2.z) ? py1 : py2;
  vec3 N = normalize(cross(dx, dy));
  if (dot(N, P) > 0.0) N = -N;
  const float R = 1.1;
  float rUv = R / (2.0 * uTanXY.y * P.z);
  rUv = clamp(rUv, 3.0 * px.y, 0.09);
  float a0 = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float occ = 0.0;
  for (int i = 0; i < 8; i++) {
    float f = (float(i) + 0.5) / 8.0;
    float an = a0 + float(i) * 2.39996;
    vec2 q = uv + vec2(cos(an) * uTanXY.y / uTanXY.x, sin(an)) * rUv * sqrt(f);
    vec3 v = vPosAt(q) - P;
    float vv = dot(v, v);
    occ += max(dot(v, N) - 0.02 * P.z * 0.05 - 0.03, 0.0) / (vv + 0.02) * (1.0 - smoothstep(R * R * 0.6, R * R * 1.6, vv));
  }
  return pow(clamp(1.0 - min(uAo, 1.0) * 1.6 * occ / 8.0, 0.0, 1.0), 1.5);
}

// Réflexion locale sur la couche d'eau. Coordonnées caméra avec z positif.
// Le pas est projeté. L'inverse de la profondeur suit une droite dans l'image.
// En dehors du cadre, on conserve le reflet lointain calculé par la route.
uniform vec4 uVertical;
uniform sampler2D uRadiance;
const float film = ${F(({neon:1,port:.67,cote:.16})[MONDE.id]||0)};
vec3 answer(vec2 q){ return dec(textureLod(uRadiance,q,0.0).rgb); }
vec3 pavement(vec2 uv,vec2 px){
  if (film <= 0.0) return vec3(0.0);
  vec3 P = vPosAt(uv);
  if(P.z>86.0 || abs(dot(uVertical.xyz,P)+uVertical.w)>0.008+P.z*.0006)return vec3(0.0);
  vec4 base=textureLod(uRadiance,uv,0.0);
  if(base.a<0.60||base.a>0.96) return vec3(0.0);
  float wet=clamp((base.a-0.62)*3.125,0.0,1.0);
  vec3 ray=reflect(normalize(P),uVertical.xyz);
  float d=max(.01,dot(ray,uVertical.xyz));
  if(ray.z<.035||d<.012)return vec3(0.0);
  vec3 finish=P+ray*min(86.0,14.0/d);
  vec2 reach=0.5+finish.xy/(2.0*uTanXY*finish.z)-uv;
  vec2 borders=(step(vec2(0.0),reach)-uv)/mix(vec2(.000001),reach,greaterThan(abs(reach),vec2(.000001)));
  float end=min(1.0,min(abs(borders.x),abs(borders.y)));
  float iz0=1.0/P.z,diz=1.0/finish.z-iz0;
  float low=0.0, hi=0.0;
  // Échantillonnage serré près des roues, espacé vers les façades.
  for(int k=1;k<=12;k++){
    float f=float(k)/12.0;
    float t=end*f*(0.39+0.61*f);
    float z=1.0/(iz0+diz*t), nearZ=zLin(uv+reach*t);
    if (z - nearZ > .018+z*.0014) { hi=t; break; }
    low=t;
  }
  if(hi==0.0)return vec3(0.0);
  for(int k=0;k<4;k++){
    float mid=.5*(low+hi);
    float z=1.0/(iz0+diz*mid);
    if(z-zLin(uv+reach*mid)>.012+z*.0012)hi=mid;
    else low=mid;
  }
  vec2 hit=uv+hi*reach;
  float z=1.0/(iz0+diz*hi);
  float gap=z-zLin(hit);
  float conf=1.0-smoothstep(.10+.021*z,.38+.081*z,gap);
  vec2 edge=smoothstep(vec2(0.0),vec2(.047),min(hit,1.0-hit));
  conf*=edge.x*edge.y*(1.0-smoothstep(50.0,86.0,P.z));
  float phase=fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))-.5;
  float width=(1.0+5.8*(1.0-wet))*min(2.5,.65+hi*3.0);
  vec2 blur=vec2(.51,1.23)*px*width;
  hit+=blur*phase;
  vec3 v=answer(hit)*.42+(answer(hit-blur)+answer(hit+blur))*.18;
  blur.x*=-1.53;
  v+=(answer(hit-blur*1.47)+answer(hit+blur*1.47))*.11;
  vec3 source=dec(base.rgb);
  float grazing=pow(1.0-d,3.0);
  vec3 delta=v*(.40+.48*grazing)-source*.77;
  return (delta/(1.0+.26*abs(delta)))*film*conf*(.11+.76*wet)*(.52+.48*grazing);
}
// Codage signé sur les trois canaux libres de la cible AO 8 bits.
vec3 packLight(vec3 v){
  return (128.0+sign(v)*sqrt(abs(v))*105.0)/255.0;
}
void main(){
  vec2 sz=vec2(textureSize(uDepth,0));
  vec2 uv=(floor(gl_FragCoord.xy)*2.0+.5)/sz;
  o=vec4(ssao(uv),packLight(pavement(uv,1.0/sz)));
}
`;
// <<< RÉALISME
