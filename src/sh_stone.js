// Le sol, les pitons et les blocs lointains partagent le même plan de coupe.
// L'origine flotte par multiples de 1024 m. Les fréquences entières gardent
// les veines et les cassures au même endroit pendant le changement de repère.
export const STONE = `
vec3 sandstone(vec3 base,vec3 pos,float slope,float meters,inout vec3 n){
  vec2 grid=(pos.xz+uOriginXZ)/1024.;
  float y=pos.y;
  float detail=1.-smoothstep(74.,185.,meters);
  vec2 field=texture(uRelief,grid*vec2(8.,6.)+vec2(.002,.003)*y).rg-.5;
  float warp=2.45*field.x+.31*field.y;
  float bed=y+warp+.49*sin(y*.61)+.26*sin(y*.13);
  vec2 uv=vec2(dot(grid,vec2(17.,23.)),bed*.079);
  vec4 fines=texture(uRelief,uv*vec2(2.,3.));
  vec4 layers=texture(uRelief,uv*vec2(1.,.26)+.4);
  vec2 fissure=vec2(dot(grid,vec2(23.,31.)),.014*y)+.016*field+.0038*(fines.rg-.5);
  vec4 cell=texture(uRelief,fissure);
  vec4 ledge=texture(uRelief,fissure+vec2(.0038,.0046));
  float crack=1.-smoothstep(.018,.12,cell.b);
  float bevel=clamp(5.*(ledge.b-cell.b),-1.,1.)*(1.-smoothstep(.02,.3,cell.b));
  float line=1.-smoothstep(.01,.14,layers.b);
  float breakage=smoothstep(.24,.68,layers.g+.28*field.y);
  float crust=smoothstep(.52,.87,.57*layers.r+.28*fines.r+.22*sin(bed*1.07)+.07);
  float varnish=smoothstep(.54,.86,cell.g+field.y*.59-.10*crust);
  // Strates secondaires écrêtées par la corrosion. Les lignes étroites
  // s'estompent au-delà d'un pixel, indépendamment du champ de vision.
  float seam=bed*.63+.31*layers.g+.074*fines.g;
  float spacing=abs(fract(seam)-.5);
  float width=clamp(fwidth(seam),.002,.39);
  float sandstoneEdge=(1.-smoothstep(.019,.048+width,spacing))*(1.-smoothstep(.09,.32,width));
  float cleft=clamp((.27-cell.b)*3.7,0.,1.)*smoothstep(.41,.73,cell.r+.34*field.x);
  float low=smoothstep(-1.,5.,y+2.1*field.y);
  float lift=0.,grit=0.;
  if(uQ>.5 && uSunDisk>.5 && meters<185.){
    vec4 chips=texture(uRelief,vec2(dot(grid,vec2(-142.,116.)),.123*bed)+.013*layers.rg);
    vec4 pores=texture(uGrain,vec2(dot(grid,vec2(82.,119.)),.214*bed))-.5;
    float chipsEdge=1.-smoothstep(.02,.128,chips.b);
    lift=(chips.a-.5)*.31+pores.g*.31;
    grit=(pores.r*.74+.34*(chips.g-.5)+.34*pores.a-.43*chipsEdge*breakage)*detail;
  }
  vec3 rock=mix(base,vec3(.473,.155,.066),.46);
  rock=mix(rock,vec3(.78,.473,.26),crust*.81);
  rock=mix(rock,vec3(.149,.061,.051),varnish*.5);
  // Les rebords blanchis et le fond de la fente sont décalés dans la
  // direction de la lumière. Les facettes ne suivent pas la caméra.
  float joint=(.30+.70*breakage)*crack;
  float shade=.93+.27*field.x+.25*(fines.g-.5)+.31*(layers.a-.5)
              +.24*(cell.a-.5)+.15*bevel-.54*joint-.26*line*breakage+.89*grit;
  float mask=(.54+.46*slope)*(1.-smoothstep(315.,736.,meters));
  shade*=1.-.42*cleft-.33*sandstoneEdge*breakage;
  rock=mix(rock,vec3(.29,.079,.046),.31*varnish+.13*breakage);
  rock*=max(.18,shade)*mix(vec3(.55,.57,.73),vec3(1.),low);
  vec2 tilt=vec2(bevel*.64+.58*(cell.g-.5)+lift*detail,
                 .086+.51*(fines.r-.5)+.36*(layers.g-.5)-.52*joint+.6*grit-.47*line-.42*sandstoneEdge*breakage);
  vec3 tangent=vec3(n.z,0.,-n.x);
  n=normalize(n+mask*(tangent*tilt.x*.76+vec3(0.,tilt.y,0.)*slope));
  return mix(base,rock,mask);
}
`;
