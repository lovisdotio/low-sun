// Maillages des pièces du trafic. Les dimensions restent relatives aux demi-axes
// du corps rigide. Aucun tirage dans les générateurs du trafic ou des chocs.
const PAINT=0, RUBBER=1, STEEL=2, CHROME=3, GLASS=4, EDGE=5, TRIM=6, SEAM=7;
export const PANEL={chip:0,wheel:1,hood:2,trunk:3,door:4,bumper:5,mirror:6,strip:7,corner:8,lens:9,shard:10,grille:11,hub:12};
const {sin,cos,PI}=Math;
const tau=2*PI;
export function panelId(kind,sub,mat,sx,sz) {
  if(kind)return kind;
  if(sub===1)return PANEL.corner;
  if(sub===2)return PANEL.hub;
  if(sub===3)return PANEL.lens;
  if(mat===1 || sx>sz*3.7)return PANEL.strip;
  if(mat===0)return PANEL.grille;
  return sx>sz*1.1?PANEL.chip:PANEL.shard;
}
export function panelGeometry(){
  const meshes=[];
  let data;
  const begin=id=>{data=[];meshes[id]=data;};
  const tri=(a,b,c,mat)=>{
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
    const x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2];
    let nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x;
    const len=Math.hypot(nx,ny,nz);
    if(len<1e-9)return;
    nx/=len;ny/=len;nz/=len;
    for(const p of [a,b,c])data.push(p[0],p[1],p[2],nx,ny,nz,mat);
  };
  const quad=(a,b,c,d,m)=>{tri(a,b,c,m);tri(a,c,d,m);};
  const between=(a,b,m,loop=false)=>{
    for(let i=loop?0:1;i<a.length;i++){
      const j=(i+a.length-1)%a.length;quad(a[j],a[i],b[i],b[j],m);
    }
  };
  const fan=(o,ring,m)=>{
    for(let i=0;i<ring.length;i++)tri(o,ring[i],ring[(i+1)%ring.length],m);
  };
  // Joncs et nervures. Le chemin et les décalages sont en coordonnées locales.
  function band(path,a,b,m){
    const rim=path.map(p=>[[a,0],[0,b],[-a,0],[0,-b]].map(([x,y])=>[p[0]+x,p[1]+y,p[2]]));
    for(let i=1;i<path.length;i++)between(rim[i-1],rim[i],m,true);
  }
  function deck(lid) {
    begin(lid?PANEL.trunk:PANEL.hood);
    const cols=[-1,-.94,-.76,-.55,-.31,-.12,.13,.36,.58,.77,.94,1];
    const rows=[-1,-.91,-.61,-.34,.06,.39,.61,.83,.94,1];
    // Bombé et pli transversal irrégulier près de la lèvre d'attaque.
    function p(x,z,y=0){
      const f=lid?-z:z,q=Math.abs(x);
      const crease=Math.exp(-((f-.54-x*.24)**2)*40);
      const rib=Math.exp(-((q-.56+.07*f)**2)*155);
      const crown=.58-.67*q*q+.31*rib-.34*f-.39*f*f;
      const dent=crease*(.29+.31*sin(x*6))+(x>.51&&f>.6?.34:0);
      return [x*(.989-.045*f-.07*Math.abs(f)**6),crown-dent+y,f*(1-.092*q**6)*(lid?-1:1)];
    }
    let prev,under;
    for(const z of rows){
      const a=cols.map(x=>p(x,z)),b=cols.map(x=>p(x,z,-.24));
      if(prev){between(a,prev,PAINT);between(b,under,TRIM);}
      if(Math.abs(z)===1)between(a,b,EDGE);
      prev=a;under=b;
    }
    for(const s of [-1,1]){
      between(rows.map(z=>p(s,z)),rows.map(z=>p(s,z,-.24)),STEEL);
      band(rows.map(z=>p(s*.8,z,-.32)),.027,.34,STEEL);
      band(rows.slice(1,-1).map(z=>p(s*(.13+.51*(z+1)/2),z,-.34)),.035,.39,STEEL);
      band([p(s*.59,-.96,-.25),p(s*.59,-.86,-.72),p(s*.57,-.72,-.82)],.025,.23,RUBBER);
    }
    for(const z of [-.79,.48,.85])between(cols.slice(1,-1).map(x=>p(x,z,-.3)),cols.slice(1,-1).map(x=>p(x,z+.062,-.71)),STEEL);
    if(lid){
      const line=cols.map(x=>p(x,-.896,.11));
      between(line,cols.map(x=>p(x,-.95,.16)),CHROME);
    }else{
      for(let i=0;i<6;i++){
        const z=-.86+.033*i;
        for(const s of [-1,1])quad(p(s*.23,z,.12),p(s*.48,z,.12),p(s*.48,z+.017,.12),p(s*.23,z+.017,.12),SEAM);
      }
    }
  }
  deck(false);deck(true);
  begin(PANEL.door);
  // Portière droite. Devant en +z, garniture vers l'habitacle. Son homologue
  // gauche est réfléchie par le programme de sommets autour du même pivot.
  const levels=[[-.99,-.84,.77,.06],[-.89,-.96,.85,.48],[-.68,-.982,.92,.72],
    [-.54,-.99,.94,.54],[-.46,-.994,.951,.86],[-.11,-.98,.978,1],
    [.052,-.963,.982,.85],[.137,-.938,.954,.42],[.166,-.918,.942,.13]];
  const sides=[-1,-.92,-.66,-.31,.03,.36,.73,.91,1];
  const outer=levels.map(([y,a,b,x])=>sides.map(u=>[
    x-.36*u*u-.86*Math.exp(-((y+.36-u*.32)**2)*17-((u-.42)**2)*4),
    y+.038*u,a+(u+1)*(b-a)*.5]));
  const inner=outer.map(row=>row.map(([x,y,z])=>[-.81+.14*x+.21*z*z,y,z]));
  for(let j=1;j<levels.length;j++){
    between(outer[j-1],outer[j],j===3?TRIM:PAINT);
    between(inner[j],inner[j-1],j<2?RUBBER:TRIM);
  }
  for(const i of [0,8]){
    between(outer.map(row=>row[i]),inner.map(row=>row[i]),STEEL);
    between(outer[i],inner[i],i?CHROME:RUBBER);
  }
  const frame=[[-.03,.12,-.91],[-.26,.74,-.855],[-.36,.939,-.77],[-.4,1,-.644],
    [-.45,1,.219],[-.42,.938,.37],[-.29,.72,.586],[-.15,.175,.919]];
  const gasket=frame.map(([x,y,z])=>[x-.44,.16+(y-.16)*.89,z*.914]);
  between(frame,gasket,PAINT);
  between(frame,frame.map(([x,y,z])=>[x-.66,y,z]),STEEL);
  between(gasket,gasket.map(([x,y,z])=>[x-.42,y,z]),RUBBER);
  between(frame.map(([x,y,z])=>[x+.12,y,z]),frame.map(([x,y,z])=>[x+.12,.15+(y-.15)*.961,z*.971]),CHROME);
  // Bord cassé avec triangles de verre encore tenus dans le joint.
  const top=[[-.844,.716],[-.77,.563],[-.704,.643],[-.628,.294],[-.56,.401],[-.49,.29],[-.37,.377],[-.268,.229],[-.14,.31],[-.098,.203],[.221,.294],[.31,.223],[.52,.417],[.64,.316],[.765,.40],[.862,.21]];
  between(top.map(([z,y])=>[-.39-.35*y,y,z]),top.map(([z])=>[-.22,.135,z]),GLASS);
  band([[1,.02,-.726],[1.46,.015,-.67],[1.51,.016,-.42],[1,.02,-.37]],.12,.035,CHROME);
  band([[-.72,-.25,-.67],[-1.52,-.277,-.59],[-1.64,-.33,.2],[-.86,-.027,.48]],.28,.061,RUBBER);
  for(let i=0;i<16;i++){
    const pt=a=>[-.93,-.632+.192*cos(a),.54+.166*sin(a)];
    tri([-.895,-.632,.54],pt(i*tau/16),pt((i+1)*tau/16),i%2?RUBBER:SEAM);
  }
  // Pare-chocs embouti avec bande de gomme et retours latéraux.
  function bumper(full){
    begin(full?PANEL.bumper:PANEL.corner);
    const path=full?[-1,-.98,-.91,-.76,-.54,-.32,-.09,.17,.42,.59,.77,.91,.99]:[-1,-.58,-.27,.24,.67,.91];
    const profile=[[-.96,-.45],[-.84,.53],[-.52,.98],[-.22,1.02],[-.19,1.21],[.21,1.21],[.23,1.01],[.68,.94],[.88,.58],[1,-.41],[.74,-.59],[-.81,-.71]];
    function cross(x){
      const curl=(full?2.85:1.17)*Math.abs(x)**7;
      return profile.map(([y,z])=>[x*(1+.014*z),y+.25*sin(x*5)+.35*x,z-curl-.27*Math.sin(x*3)]);
    }
    for(let i=1;i<path.length;i++){
      const a=cross(path[i-1]),b=cross(path[i]);
      for(let j=0;j<profile.length;j++){
        const k=(j+1)%profile.length;
        quad(a[j],a[k],b[k],b[j],j>=3&&j<=5?RUBBER:j>=9?STEEL:CHROME);
      }
    }
    for(const x of (full?[-.56,.56]:[.1])){
      band([[x,0,-.38],[x,.09,-1],[x+.024,-.13,-1.64]],full?.045:.17,.38,STEEL);
    }
  }
  bumper(true);bumper(false);
  begin(PANEL.mirror);
  const loop=(z,r)=>Array.from({length:12},(_,i)=>[.18+r*1.07*cos(i*tau/12),.23+r*.68*sin(i*tau/12),z]);
  const lip=loop(-.58,.97);
  fan([.21,.18,-.53],loop(-.6,.86),GLASS);
  between(loop(-.6,.86),lip,CHROME,true);between(lip,loop(.31,.95),RUBBER,true);
  between(loop(.31,.95),loop(.82,.62),CHROME,true);
  fan([.11,.17,.92],loop(.82,.62),STEEL);
  band([[-1.22,-.93,.24],[-.49,-.68,.13],[-.29,-.11,-.03]],.28,.19,RUBBER);
  // Éclats de formes asymétriques, avec cassure franche et tranche à nu.
  for(const id of [PANEL.chip,PANEL.shard,PANEL.lens,PANEL.grille,PANEL.strip]){
    begin(id);
    const outline=id===PANEL.chip?[[-1,-.21],[-.44,-.94],[.39,-.76],[.29,-.46],[.96,-.38],[.53,.43],[.56,.92],[-.38,.71],[-.34,.49],[-.86,.67]]:
      id===PANEL.shard?[[-.83,-.82],[.16,-.45],[1,-.92],[.83,.15],[.35,.14],[.62,.46],[-.43,1]]:
      id===PANEL.lens?[[-.99,-.59],[.13,-.94],[.94,-.13],[.35,.06],[.47,.48],[-.56,.95]]:
      id===PANEL.grille?[[-1,.12],[-.44,-.96],[.92,-.31],[.17,.29],[.23,1],[-.78,.52]]:
      [[-1,-.75],[-.21,-.97],[.4,-.89],[.88,-.69],[1,.84],[.44,.68],[-.11,.93],[-.86,.61]];
    const a=outline.map(([x,z],j)=>[x,.7*Math.sin(2.6*x+id)+.24*Math.sin(j*9),z]);
    const b=a.map(([x,y,z])=>[x,y-.39,z]);
    fan([0,-.08,0],a,PAINT);fan([0,-.47,0],b,id===PANEL.lens?PAINT:TRIM);
    between(a,b,id===PANEL.grille?RUBBER:id===PANEL.lens?PAINT:EDGE,true);
  }
  for(const cap of [true,false]){
    begin(cap?PANEL.hub:PANEL.wheel);
    const circle=(x,r)=>Array.from({length:24},(_,i)=>[x,r*cos(i*tau/24),r*sin(i*tau/24)]);
    const rim=cap?[[-.46,.05],[-.46,.84],[-.9,.925],[-.83,1],[.49,1],[.82,.89],[.46,.78],[.92,.42],[1,.27],[.77,0]]:
      [[-.85,0],[-.85,.55],[-1,.73],[-.92,.95],[-.76,1],[.76,1],[.92,.95],[1,.73],[.85,.55],[.85,0]];
    for(let i=1;i<rim.length;i++)between(circle(...rim[i-1]),circle(...rim[i]),PAINT,true);
  }
  return meshes.map(v=>new Float32Array(v));
}
