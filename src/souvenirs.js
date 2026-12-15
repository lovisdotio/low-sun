import { habitat } from './habitat.js';
// Sculptures et enseignes du bord de route, construites une seule fois pour
// le monde actif. Les anneaux voisins partagent les sommets et les normales.
const {PI,sin,cos,hypot}=Math, turn=2*PI;
const glaze=248;
export function souvenirs(world,start,quad,panel){
  let mesh;
  function begin(name){mesh=start(name)}
  // Une nuance froide dans les creux de la porcelaine, plus chaude dans
  // ceux du vinyle. La teinte est inscrite dans les octets RVB du modèle.
  function patina(falloff){
    for(const v of mesh.points){
      if(v[5]!==glaze)continue;
      const [x,y,z]=v[0],color=v[4];
      const f=Math.min(.58,Math.max(0,falloff(x,y,z)+.125*Math.max(0,-v[2]/127)));
      const r=(color>>16)*(1-f*(world==='neon'?1.11:.71));
      const g=((color>>8)&255)*(1-f*.88),b=(color&255)*(1-f*(world==='neon'?.42:.76));
      v[4]=Math.round(r)<<16|Math.round(g)<<8|Math.round(b);
    }
  }
  function vertex(x,y,z,nx,ny,nz,c,e){
    const r=127/(hypot(nx,ny,nz)||1);
    mesh.points.push([[x,y,z],nx*r,ny*r,nz*r,c,e]);
  }
  function join(n,first=false,last=false){
    const k=mesh.points.length-2*n;
    for(let j=0;j<n;j++){
      const a=k+j,b=k+(j+1)%n;
      if(!first)mesh.indices.push(a,b,a+n);
      if(!last)mesh.indices.push(a+n,b,b+n);
    }
  }
  function oval(x,y,z,w,h,d,c,e=0,n=10){
    const rows=n/2;
    for(let i=0;i<=rows;i++){
      const v=PI*(i/rows-.5),r=cos(v),b=sin(v);
      for(let j=0;j<n;j++){
        const u=turn*j/n,a=cos(u)*r,f=sin(u)*r;
        vertex(x+w*a,y+h*b,z+d*f,a/w,b/h,f/d,c,e);
      }
      if(i)join(n,i===1,i===rows);
    }
  }
  // Section circulaire, rayon variable le long de la courbe. Transporter
  // la normale d'un anneau au suivant évite les torsions dans les coudes.
  function tube(path,r,c,e=0,n=6){
    let ax=0,ay=0,az=1;
    for(let i=0;i<path.length;i++){
      const [x,y,z,size=r]=path[i],p=path[i-1]||path[i],q=path[i+1]||path[i];
      const u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2],l=hypot(u,v,w);
      if(!i&&Math.abs(w)>.93*l){ax=1;az=0}
      let bx=v*az-w*ay,by=w*ax-u*az,bz=u*ay-v*ax;
      const k=hypot(bx,by,bz);
      bx/=k;by/=k;bz/=k;
      ax=(by*w-bz*v)/l;ay=(bz*u-bx*w)/l;az=(bx*v-by*u)/l;
      for(let j=0;j<n;j++){
        const a=cos(turn*j/n),b=sin(turn*j/n);
        const dx=a*ax+b*bx,dy=a*ay+b*by,dz=a*az+b*bz;
        vertex(x+dx*size,y+dy*size,z+dz*size,dx,dy,dz,c,e);
      }
      if(i)join(n);
    }
  }
  function ring(x,y,z,w,h,r,c,e=0,flat=false,n=22){
    const line=[];
    for(let i=0;i<=n;i++){
      const a=turn*i/n,b=h*sin(a);
      line.push([x+w*cos(a),y+(flat?0:b),z+(flat?b:0)]);
    }
    tube(line,r,c,e,flat?10:6);
  }
  habitat(world,{begin,quad,panel,oval,tube,ring});
  const ink=0x171528,milk=0xfff0cf,red=0xf33247,yellow=0xffb31b;
  const each=[-1,1];
  if(world==='neon'){
    // Chat porte-bonheur en porcelaine sur sa console, patte articulée.
    begin('maneki');
    const mint=0x21f4e6,rose=0xff397e;
    panel(0,-1.45,0,3.24,.32,1.53,0x38203b);
    panel(0,-1.42,.78,3.16,.097,.044,rose,152);
    for(const d of [-.44,.44]){
      tube([[-3.27,-1.53,-1.53+d],[0,-1.53,d]],.11,0x28445c);
      tube([[-3.27,-2.35,-1.53+d],[-.62,-1.53,-.29+d]],.062,0x324252);
    }
    ring(0,.25,-.32,1.88,1.88,.085,mint,123,false,32);
    oval(0,-.66,0,1,.85,.68,milk,glaze,16);
    oval(0,-.25,.07,1.05,.26,.72,red,67,12);
    oval(0,.54,.1,1.24,.99,.81,milk,glaze,24);
    oval(0,-.49,.79,.27,.29,.23,yellow,62);
    tube([[0,-.67,1.02],[0,-.54,1.03]],.032,ink);
    for(const t of each){
      tube([[t*.79,.88,.04,.47],[t*.9,1.31,.02,.34],[t*1.12,1.79,.01,.025]],0,milk,glaze,10);
      quad([t*.69,1.22,.364],[t*1.08,1.66,.17],[t*1.18,1.15,.30],null,rose,60);
      tube([[t*.19,.48,.913],[t*.31,.61,.91],[t*.46,.65,.87],[t*.58,.59,.83],[t*.68,.47,.762]],.052,ink);
      oval(t*.72,.272,.72,.162,.095,.052,rose,67,8);
      tube([[0,.27,.933],[t*.13,.18,.912],[t*.237,.24,.872]],.027,ink);
      for(const v of [-1,1])tube([[t*.94,.34+.09*v,.62],[t*1.49,.32+.24*v,.61]],.026,yellow,120,4);
    }
    oval(0,.315,.92,.098,.064,.055,0xa62749,20,8);
    oval(-.70,-.86,.55,.40,.32,.36,milk,glaze);
    for(let i=-1;i<2;i++)oval(.21*i,1.25,.62,.074,.178,.042,0xd86529,46,8);
    patina((x,y,z)=>.163*Math.exp(-8*(y+.28)**2)+.113*Math.exp(-4*(y+1.54)**2)+.062*(1-z));
    begin('paw');
    oval(0,.374,0,.32,.647,.292,milk,glaze,12);
    oval(0,.92,.07,.423,.439,.338,milk,glaze,14);
    oval(0,.85,.4,.204,.142,.045,rose,68,8);
    for(let i=-1;i<2;i++)oval(.186*i,1.13-.07*Math.abs(i),.378-.036*Math.abs(i),.068,.083,.042,rose,74,8);
    patina((x,y)=>.17*Math.max(0,1-y));
    // Banc de carpes suspendues sous le viaduc. Deux lisérés lumineux
    // rendent la direction du poisson lisible même à contre-jour.
    begin('koi');
    for(const t of each)tube([[t*.71,2.14,0],[t*.71,-1.74,0]],.021,0x657582,3,4);
    oval(0,-2.18,0,1.59,.626,.484,0,254,16);
    for(const t of each){
      const v=[1.36,-2.18,0];
      quad(v,[2.27,-2.18+t*.83,0],[2.08,-2.18+t*.19,.11],[1.89,-2.18,0],0,254);
      tube([[1.16,-2.18,0],[2.27,-2.18+t*.83,0]],.043,yellow,94);
      quad([-.68,-2.18+t*.44,0],[.26,-2.18+t*.94,0],[.82,-2.18+t*.39,0],null,milk,37);
      oval(-.99,-2.08,t*.36,.206,.214,.081,milk,68);
      oval(-1.04,-2.07,t*.435,.11,.116,.044,ink,0,8);
      for(let i=0;i<3;i++){
        const x=i*.48-.61;
        tube([[x+.14,-1.665,t*.27],[x,-1.93,t*.461],[x-.014,-2.24,t*.488],[x+.14,-2.58,t*.366]],.052,milk,68);
      }
    }
    // Le point d'attache des fils sert de pivot.
    for(const v of mesh.points)v[0][1]-=2.14;
  }
  if(world==='port'){
    // Le capitaine du port a commandé la mauvaise taille de canard.
    function duck(y,k,n){
      const body=0xffc729,beak=0xff5815;
      const ball=(x,h,z,a,b,d,c,e=6,m=n)=>oval(k*x,y+k*h,k*z,k*a,k*b,k*d,c,e,m);
      ball(0,.60,-.14,.89,.64,1.12,body,glaze);
      ball(0,1.36,.4,.692,.675,.669,body,glaze);
      ball(0,.92,-.99,.43,.31,.4,body,glaze,10);
      ball(0,1.223,1.067,.445,.112,.335,0xb33011,4,10);
      ball(0,1.28,1.055,.483,.111,.388,beak,glaze,12);
      for(const t of each){
        ball(t*.76,.64,-.24,.24,.39,.684,0xffa81e,glaze,12);
        ball(t*.43,1.52,.909,.092,.108,.084,ink,0,10);
        ball(t*.43,1.558,.982,.03,.036,.03,milk,28,6);
      }
      patina((x,h,z)=>{
        const v=(h-y)/k;
        return .23*Math.exp(-15*(v-.984)**2)*Math.max(0,z/k)+.36*Math.max(0,.62-v)
          +(k>1?.3*Math.max(0,v-1.48):0);
      });
    }
    begin('duckling');
    duck(0,1,10);
    begin('skipper');
    const navy=0x163253,rope=0x35363e;
    duck(-25.3,3.29,24);
    // Visière et casquette de marin. Les quatre élingues rejoignent
    // le même palonnier, point de pivot du chargement entier.
    oval(0,-19.11,1.39,1.61,.26,1.64,navy,2,14);
    oval(0,-19.04,2.21,1.55,.16,1.49,ink,1,14);
    oval(0,-18.68,1.27,1.87,.61,1.78,milk,7,16);
    oval(0,-18.79,3,.34,.33,.116,navy);
    tube([[0,-18.619,3.118],[0,-18.953,3.118]],.032,yellow,14);
    tube([[-.162,-18.814,3.11],[-.107,-18.905,3.119],[0,-18.942,3.121],[.107,-18.905,3.119],[.162,-18.814,3.11]],.034,yellow,14);
    oval(0,-18.631,3.112,.063,.059,.064,yellow,13,8);
    panel(0,-25.57,0,7.05,.54,8.20,navy);
    panel(0,-25.41,0,7.13,.135,8.23,0xff9321,3);
    for(let i=-3;i<=3;i++)panel(0,-25.91,1.24*i,6.99,.165,.129,0x585257);
    for(const t of each)panel(t*2.87,-26.03,0,.23,.22,8.17,0x4b4743);
    for(let i=-4;i<=4;i++)panel(i*.754,-25.611,4.112,.368,.12,.024,0xffac19);
    for(const t of each){
      tube([[t*.58,.33,0],[t*.58,-15,0]],.056,rope,0,5);
      for(const q of each){
        tube([[t*3.4,-25.42,q*3.89],[t*3.4,-20.1,q*3.86],[t*.51,-15,q*.24]],.065,rope,0,5);
        oval(t*3.42,-25.3,q*3.94,.14,.139,.14,0xff3a18,100,6);
      }
    }
    panel(0,-15,0,2.15,.78,.79,0xc86d17);
    for(let j=-2;j<=2;j++)panel(j*.406,-15,.401,.195,.738,.02,ink);
  }
  if(world==='canyon'){
    begin('sheriff');
    ring(0,-.91,0,.297,.30,.119,0xdd2c18,6,true,14);
    quad([-.32,-.92,.27],[.319,-.91,.27],[.08,-1.49,.32],null,0xf23a20,7);
    for(const t of each){
      oval(.18*t,-.47,.298,.202,.132,.064,ink,1);
      oval(.18*t,-.425,.346,.155,.052,.021,0x59b6b6,1,8);
      tube([[t*.308,-.45,.299],[t*.324,-.44,-.12]],.024,ink,0,4);
      tube([[0,-.638,.34,.05],[t*.13,-.69,.36,.087],[t*.28,-.718,.324,.058],[t*.42,-.62,.297,.008]],0,0x411f11,0,6);
    }
    oval(.027,-1.06,.339,.086,.08,.043,yellow,4,8);
    begin('tenGallon');
    // Relevé de chaque côté, bord roulé, ruban en cuir et boucle en laiton.
    for(let i=0;i<20;i++){
      const edge=(j,k)=>{
        const x=cos(j*PI/10)*k;
        return [x,.33*x*x-.078-.058*sin(j*PI/10),sin(j*PI/10)*k*.78];
      };
      const a=edge(i,.12),b=edge(i+1,.12),p=edge(i+1,1),q=edge(i,1);
      quad(a,b,p,q,0,255);
      quad(q,p,[p[0],p[1]+.065,p[2]],[q[0],q[1]+.065,q[2]],0xb07338);
    }
    tube([[0,-.1,0,.51],[0,.287,0,.465],[0,.5,0,.427],[0,.58,0,.355],[0,.514,0,.002]],0,0,255,16);
    ring(0,.15,0,.456,.46,.065,0x591f14,1,true,16);
    oval(0,.149,.513,.106,.087,.023,0xffb339,2,8);
    // Montgolfière à fuseaux cousus. Une silhouette entière avec nacelle,
    // cordages, soupape au sommet et liseré clair au bas de l'enveloppe.
    begin('aerostat');
    const shape=[[1.32,4.24],[2.57,6.43],[5.21,10.04],[6.56,13.33],[6.36,16.18],[4.97,18.22],[2.78,19.69],[.06,20.13]];
    for(let j=0;j<16;j++){
      const point=(i,t)=>{
        const [r,y]=shape[i],a=(j+t)*PI/8,rad=r*(t===.5?1.04:.984);
        return [rad*cos(a),y,rad*sin(a)];
      };
      for(let i=1;i<shape.length;i++)for(const t of [0,.5]){
        const white=j%2===0;
        quad(point(i-1,t),point(i-1,t+.5),point(i,t+.5),point(i,t),white?0xffe4af:0,white?3:255);
      }
    }
    ring(0,4.26,0,1.38,1.38,.16,ink,0,true,12);
    panel(0,.7,0,1.98,1.42,1.75,0x75462d);
    for(const t of each)for(const f of each)tube([[t*.9,1.3,f*.85],[t*.94,4.5,f*.91]],.055,ink,0,4);
    oval(0,3.96,0,.32,.99,.34,0xffa938,68,8);
  }
  if(world==='cote'){
    begin('flamingo');
    const pink=0xff4a7e,light=0xff91ad;
    ring(0,.384,-.18,1.066,.923,.395,pink,glaze,true,30);
    tube([[-.57,.36,.56,.324],[-.84,.94,.43,.261],[-1.077,1.49,.264,.234],
      [-1.063,1.97,.219,.219],[-.885,2.381,.235,.23],[-.464,2.59,.291,.26],
      [-.246,2.564,.361,.284]],0,pink,glaze,14);
    oval(-.274,2.545,.32,.56,.52,.45,pink,glaze,16);
    tube([[.063,2.478,.469,.279],[.361,2.432,.496,.252],[.54,2.308,.513,.187]],0,milk,7,10);
    tube([[.54,2.308,.513,.188],[.683,2.117,.504,.16],[.697,1.917,.481,.093],[.65,1.847,.452,.003]],0,ink,1,10);
    for(const t of each){
      const z=.32+t*.415;
      oval(-.234,2.623,z,.313,.238,.111,0xffcc39,10);
      oval(-.234,2.625,z+t*.04,.285,.211,.121,0x122233,0);
      tube([[-.334,2.71,z+t*.148],[-.242,2.747,z+t*.148]],.025,0xade9ef,19);
      oval(.216,.635,t*.949-.172,.635,.266,.275,light,glaze,12);
      for(let j=0;j<3;j++)oval(-.046+j*.23,.69,t*1.19-.172,.079,.105,.068,pink,4,8);
    }
    tube([[.882,.463,-.056,.251],[1.334,.647,-.085,.243],[1.673,1.025,-.17,.021]],0,pink,glaze,10);
    patina((x,y,z)=>.29*Math.max(0,.59-y)+.18*Math.max(0,1-hypot(x,z)));
    // Poulpe cerf-volant. Le point d'attache est au sol, pas au centre de
    // la voile. Les rubans ont des longueurs et des ondulations différentes.
    begin('octopus');
    const head=15.5;
    tube([[0,0,0],[-.36,6,-1.403],[0,head-.95,-1.38]],.016,0xc7ae91,0,3);
    oval(0,head,0,2.027,2.476,1.833,0,254,16);
    for(const t of each){
      oval(t*.766,head-.208,1.583,.493,.61,.263,milk,9,12);
      oval(t*.699,head-.246,1.787,.234,.339,.142,ink,1);
      oval(t*.638,head-.106,1.91,.061,.109,.039,milk,17,6);
      oval(t*1.263,head-.866,1.27,.29,.142,.137,0xffb691,8,8);
      oval(t*1.913,head+.242,.0,.538,.562,.227,0,254);
    }
    oval(0,head-1.039,1.596,.224,.305,.216,ink);
    for(let j=0;j<8;j++){
      const a=turn*j/8;
      const edge=(i,side)=>{
        const t=i/13,x=(1.03+.75*t)*cos(a),taper=.349*(1-t*.86);
        return [x+sin(9*t+a)*.636*t+side*taper,head-1.466-t*(6.02+cos(3*a)),
          sin(a)*1.17-t*t*2.69+.23*sin(7*t+a)+side*taper*.46*cos(9*t+a)];
      };
      for(let i=0;i<13;i++){
        const cuff=(i===3||i===5);
        quad(edge(i,-1),edge(i,1),edge(i+1,1),edge(i+1,-1),cuff?milk:0,cuff?246:247);
      }
    }
  }
}
