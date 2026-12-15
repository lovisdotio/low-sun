// Les quatre horizons. Les mêmes tourbillons précalculés servent au ciel
// et à la mer. Seule la lumière et la dérive des deux couches sont animées.
import { MONDE } from './monde.js';
const place=MONDE.id;
const bay=place==='neon', dock=place==='port', mesa=place==='canyon';

// Fréquence du plafond nuageux, orientation des traînées, dérive et seuil.
const weather={
  neon:['.20,.19','.39,.24','.0014','1.74,4.06','.495','.69'],
  port:['.17,.23','.31,.19','.0019','4.21,3.04','.481','.87'],
  canyon:['.148,.236','.27,.186','.0013','1.23,3.27','.531','.88'],
  cote:['.18,.207','.235,.38','.0017','3.47,1.95','.484','.86']
}[place];
const [size,streak,wind,seed,threshold,alpha]=weather;

const zenith={
  neon:`
  // La ville colore les nuages par-dessous. Le bord qui fait face à
  // la lune reste bleu. Les trouées laissent voir les étoiles.
  vec3 dark=vec3(.008,.012,.039);
  vec3 rim=mix(vec3(.086,.036,.133),vec3(.046,.111,.202),sat(.52+.62*d.x));
  vec3 light=mix(dark,rim,.16+.53*sunward+.31*low);
  light+=vec3(.106,.156,.251)*pow(mu,22.)*(.34+.82*rimK);
  light+=vec3(.123,.032,.074)*low*sat(.76-.81*d.x)*edge;
  vec3 fine=vec3(.085,.057,.144);
  `,
  port:`
  // Une ligne de cuivre très basse entre les nuages et les portiques.
  vec3 dark=vec3(.033,.043,.093)+vec3(.144,.063,.043)*low;
  vec3 rim=vec3(.277,.225,.255)+vec3(1.75,.61,.25)*sun;
  vec3 light=mix(dark,rim,sunward*.78+.14*low);
  light+=vec3(1.39,.603,.232)*rimK*(.27+sun)*(.27+.73*low);
  vec3 fine=vec3(.49,.248,.25)+vec3(1.4,.44,.13)*sun;
  `,
  canyon:`
  // Le dessous des lenticulaires renvoie les tons du grès.
  vec3 dark=vec3(.235,.136,.223)+vec3(.25,.082,.046)*low;
  vec3 rim=vec3(1.57,.57,.31)+vec3(3.2,1.82,.57)*sun;
  vec3 light=mix(dark,rim,.19+.72*sunward);
  light+=vec3(1.76,.80,.26)*rimK*(.46+.94*sun);
  vec3 fine=vec3(1.14,.48,.37)+vec3(3.,1.14,.50)*sun;
  `,
  cote:`
  // La bordure argentée reste plus claire que la masse du nuage.
  vec3 dark=vec3(.223,.252,.42)+vec3(.73,.305,.144)*sun;
  vec3 rim=vec3(1.39,.96,.74)+vec3(2.94,1.76,.68)*sun;
  vec3 light=mix(dark,rim,.22+.73*sunward);
  light+=vec3(1.72,1.12,.51)*rimK*(.26+1.18*sun);
  vec3 fine=vec3(1.01,.74,.77)+vec3(2.55,1.33,.55)*sun;
  `
}[place];
const extra={
  neon:`
  vec3 cell=floor(d*420.);
  float star=hash21(cell.xz+cell.y*17.);
  c+=vec3(.186,.234,.35)*step(.99735,star)*smoothstep(.078,.31,d.y)*(1.-cov);
  c+=projecteurs(d)*(.80+.48*cov)*(1.-cov*.45)+avion(d);
  float disc=smoothstep(.999846,.99992,mu);
  c+=vec3(2.5,2.68,3.)*disc*uSunDisk*(1.-.6*cov)*(.84+.16*vnoise(d.xy*4000.));
  `,
  port:`
  if(d.y<.305)c=fumees(d,c,vec3(.52,.24,.16),vec3(.048,.045,.087),5.);
  c+=vec3(.98,.47,.21)*rais(d,13.)*pow(mu,5.)*(1.-.65*cov);
  c+=vec3(1.24,.57,.165)*sun*shafts*(1.-cov);
  c+=vec3(41.,16.,4.)*uSunDisk*smoothstep(.99988,.99996,mu)*(1.-.94*cov);
  `,
  canyon:`
  c+=vec3(1.81,.76,.26)*sun*shafts*(1.-cov);
  c+=vec3(68.,44.,18.)*uSunDisk*smoothstep(.99986,.99996,mu)*(1.-.85*cov);
  // Traînée du vol qui passe en altitude, dans le repère du ciel.
  float phase=.0377*uTime+2.51;
  vec2 forward=vec2(sin(phase),cos(phase));
  vec2 az=normalize(d.xz+1e-6);
  float crossway=dot(az,vec2(-forward.y,forward.x));
  float tr=d.y-.30+crossway*.10;
  float trail=(1.-smoothstep(0.,.0011+max(-crossway,0.)*.011,abs(tr)))*
    (1.-smoothstep(-.003,.0,crossway))*smoothstep(-.44,-.08,crossway)*step(0.,dot(az,forward));
  c=mix(c,vec3(1.71,.91,.65),trail*.6);
  c+=vec3(1.95,1.52,1.2)*(1.-smoothstep(.0,.0012,length(vec2(tr,crossway))))*step(0.,dot(az,forward));
  `,
  cote:`
  c+=vec3(1.34,.76,.31)*sun*shafts*(1.-cov);
  // Deux caps derrière la jetée. La brume garde l'ouverture vers le large.
  if(d.y<.109){
    vec2 az=normalize(d.xz+1e-6);
    float a=dot(az,lightDir);
    float openSea=smoothstep(.305,.91,abs(a));
    vec2 rock=textureLod(uRelief,az*vec2(.62,.47)+.182,2.1).rg;
    rock.y=.24*rock.x+.76*rock.y;
    rock+=.19*(textureLod(uRelief,az*vec2(1.77,1.19)+.45,.91).rg-.5);
    vec2 h=vec2(.007,.003)+(rock-vec2(.31,.35))*vec2(.103,.044)*openSea;
    h-=vec2(.011,.008)*(1.-openSea);
    vec2 land=1.-smoothstep(h-.0015,h+.0015,vec2(d.y));
    vec3 haze=vec3(.237,.233,.304)+vec3(.71,.346,.168)*sun;
    c=mix(c,haze,.64*land.x);
    c=mix(c,haze*vec3(.47,.72,.93),.79*land.y);
  }
  c+=vec3(86.,66.,36.)*smoothstep(.99990,.99997,mu)*uSunDisk*(1.-.88*cov);
  `
}[place];

export const SKY=`
vec3 skyFull(vec3 d){
  vec3 c=skyBase(d);
  float mu=max(dot(d,uSunDir),0.), sun=pow(mu,7.);
  // Projection continue, y compris lors d'un tour complet de caméra.
  vec2 lightDir=normalize(uSunDir.xz+1e-6);
  vec2 ray=d.xz/(d.y+.132);
  vec2 wind=vec2(uTime*${wind},-uTime*.00039);
  vec2 p=ray*vec2(${size})+vec2(${seed})+wind;
  vec2 high=ray*vec2(${streak})-wind*.56;
  vec2 upper=texture(uRelief,high+.31).rg;
  p+=.018*(upper-.5);
  vec2 deck=texture(uRelief,p).rg;
  vec2 down=texture(uRelief,p+lightDir*.017).rg;
  vec2 grain=texture(uRelief,p*3.17+wind*.38).rg;
  float n=dot(deck,vec2(.84,.16))+.24*(grain.r-.5)+.108*(grain.g-.5);
  float edge=smoothstep(${threshold}-.088,${threshold}+.158,n);
  float depth=smoothstep(${threshold},.848,n);
  float cov=smoothstep(.032,.118,d.y)*edge*${alpha};
  ${dock?'cov*=.64+.36*smoothstep(.04,.81,mu);':''}
  float rimK=sat(edge*(1.-depth)*1.15+1.51*(n-down.x))*(1.-depth*.8);
  float sunward=sat(.53+2.64*(n-dot(down,vec2(.84,.16)))-.39*depth);
  float low=1.-smoothstep(.044,.52,d.y);
  float thin=smoothstep(.571,.84,.76*upper.r+.24*grain.g)*smoothstep(.084,.26,d.y);
  ${zenith}
  c=mix(c,fine,thin*.47);
  c=mix(c,light,cov);
  ${bay?'':`
  // La lumière se faufile dans les trouées en direction du soleil.
  vec2 rel=vec2(dot(d.xz,vec2(lightDir.y,-lightDir.x)),d.y-uSunDir.y);
  vec2 polar=rel*inversesqrt(.00012+dot(rel,rel));
  float shafts=smoothstep(.50,.82,texture(uRelief,polar*.27+wind*.5).r)*.32*low*smoothstep(.041,.15,d.y);
  `}
  ${extra}
  return c;
}
`;

const water={
  cote:`
  vec3 body=mix(vec3(.042,.442,.394),vec3(.011,.148,.212),shallow);
  vec3 sky=mix(vec3(.61,.518,.468),vec3(.128,.307,.512),smoothstep(.0,.68,R.y));
  sky+=vec3(1.52,.76,.31)*sun;
  body*=.84+.35*swell.r+.14*shorter.g;
  `,
  canyon:`
  vec3 body=vec3(.041,.095,.088)*(.8+.58*swell.r);
  vec3 sky=mix(vec3(.584,.26,.126),vec3(.153,.282,.474),smoothstep(.09,.66,R.y));
  `,
  neon:`
  vec3 body=vec3(.003,.010,.023);
  vec3 sky=mix(vec3(.071,.029,.082),vec3(.012,.023,.056),smoothstep(.0,.42,R.y));
  sky+=vec3(.214,.251,.36)*pow(max(0.,dot(R,uSunDir)),20.);
  `,
  port:`
  vec3 body=vec3(.013,.039,.067)*(.82+.36*swell.r);
  vec3 sky=mix(vec3(.285,.153,.148),vec3(.044,.091,.184),smoothstep(.012,.53,R.y));
  sky+=vec3(.66,.206,.071)*sun;
  `
}[place];
// Tous les vecteurs d'échantillonnage sont des multiples de 1/1024.
// Aucun saut de la houle au changement de l'origine flottante.
const boats=bay||place==='cote';
export const OCEAN=`
${boats?'uniform vec4 uVessels[2];':''}
vec3 oceanShade(vec3 P,vec3 I,float shallow,float foam){
  vec2 wp=(P.xz+uOriginXZ)/1024.;
  float t=uTime,dist=length(P-uCam);
  vec2 swell=texture(uRelief,mat2(17.,5.,-6.,43.)*wp+vec2(.0062,-.012)*t).rg;
  vec2 shorter=texture(uRelief,mat2(57.,-26.,16.,139.)*wp-vec2(.0145,.031)*t).rg;
  vec2 capillary=texture(uGrain,wp*vec2(148.,422.)+vec2(.018,-.085)*t).gb;
  vec4 facets=ntex(wp*vec2(1696.,3232.)+t*vec2(.51,-.79))-.5;
  vec2 g=(swell-.5)*.68+(shorter-.5)*.35+(capillary-.5)*.18;
  g+=facets.rg*${bay?'.48':dock||mesa?'.175':'.337'}*(1.-smoothstep(24.,119.,dist));
  vec3 N=normalize(vec3(g.x,1.,g.y)*vec3(${dock||bay?'.46,1.,.66':mesa?'.38,1.,.42':'.75,1.,1.04'}));
  vec3 R=reflect(I,N);
  R.y=abs(R.y);
  float f=1.-clamp(dot(N,-I),0.,1.);
  float F=.043+.69*f*f*f*f*f;
  float sun=pow(max(dot(R,uSunDir),.0),8.);
  ${water}
  vec3 col=mix(body,sky,F);
  vec2 bearing=normalize(R.xz+1.e-6);
  float heading=max(0.,dot(bearing,normalize(uSunDir.xz)));
  float shine=max(0.,dot(R,uSunDir));
  float streak=pow(heading,178.)*(.16+.87*F);
  float glitter=smoothstep(.36,.50,facets.a+.31*(shorter.g-.5));
  col+=SUN_E*(streak*(.81+smoothstep(.49,.77,shorter.g)*2.04)+pow(shine,424.)*6.9);
  col+=SUN_E*pow(heading,39.)*(.45+4.35*glitter)*(.16+.81*F);
  ${bay?`col+=vec3(.197,.271,.38)*pow(heading,84.)*F*(.48+1.7*shorter.g);`:''}
  ${dock||bay?`
  // Colonnes de lumière de la rive opposée, brisées dans le clapot.
  float az=atan(bearing.x,bearing.y)*50.92958;
  float cell=floor(az);
  float gate=hash11(mod(cell,320.)+17.);
  float lamp=1.-smoothstep(.012,.16+.20*swell.r,abs(fract(az)-.5));
  vec3 light=mix(${bay?'vec3(.022,.48,.93),vec3(.98,.083,.45)':'vec3(.065,.27,.49),vec3(1.,.442,.16)'},step(.73,gate));
  col+=light*lamp*smoothstep(.51,.86,gate)*(.15+.69*shorter.g)*F*(1.-smoothstep(.033,.33,R.y));
  `:''}
  ${boats?`
  // La silhouette se brise suivant les mêmes vaguelettes que le ciel.
  // L'axe zw est déjà divisé par la longueur relative du bateau.
  if(dist<177. && uSunDisk>.5){
    for(int i=0;i<2;i++){
      vec4 hull=uVessels[i];
      vec2 delta=P.xz-hull.xy;
      if(dot(hull.zw,hull.zw)<.01||dot(delta,delta)>1296.)continue;
      vec2 local=vec2(dot(delta,hull.zw),dot(delta,vec2(hull.w,-hull.z)));
      float foil=length(local/vec2(${bay?'11.,2.85':'5.8,1.86'}));
      float fade=1.-smoothstep(116.,165.,dist);
      float waterline=foil+.19*(shorter.r-.5)+.063*facets.b;
      float rim=1.-smoothstep(.016,.113,abs(waterline-1.));
      col*=1.-fade*.68*(1.-smoothstep(.85,1.81,waterline));
      col+=vec3(.21,.31,.31)*rim*fade*smoothstep(.36,.71,shorter.g+.21*facets.a);
      vec2 proj=local+vec2(dot(R.xz,hull.zw),dot(R.xz,vec2(hull.w,-hull.z)))*
                (${bay?'2.7':'1.65'}/max(R.y,.11));
      float spec=1.-smoothstep(.65,1.17,length(proj/vec2(${bay?'10.6,2.76':'5.86,1.93'})));
      col+=spec*fade*(.32+F)*${bay?'mix(vec3(.023,.43,.52),vec3(.69,.235,.087),step(.36,swell.r))':'vec3(.46,.379,.31)'};
    }
  }`:''}
  return mix(col,vec3(1.,.969,.868),foam);
}
`;
