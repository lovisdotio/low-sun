// Les grands éléments ne sont assemblés que pour le parcours actif.
// Une famille partage son tampon, y compris quand on fait demi-tour.
const {PI,cos,sin,floor}=Math;
const tau=PI*2,both=[-1,1];
const dark=0x232337,ink=0x132130,copper=0xb26742,cream=0xffedc4,brass=0xf9b229;
const aqua=0x68f8ff,pink=0xff4877;
function noise(v){const n=sin(29.237*v+1.334)*4981.415;return n-Math.floor(n)}
export function landmarks(world,m){
  const {begin,box,quad,line,tube,oval,ring,fan}=m;
  begin('shadeProxy');
  box(0,0,0,1,1,1,dark);
  // Poutres des tabliers et charpentes en treillis.
  function lattice(x,y,z,width,h,count,steel,r){
    for(let j=0;j<=count;j++){
      const a=z+width*(j/count-.5),b=a+width/count;
      if(j<count)line([x,y+(j%2)*h,a],[x,y+(1-j%2)*h,b],r,steel);
      if(j%2===0)box(x,y+h*.5,a,2*r,h,2*r,steel);
    }
    for(const t of [0,h])box(x,y+t,z,3*r,2.1*r,width+.16,steel);
  }
  if(world==='canyon'){
    // Les courbes intérieure et extérieure de l'arche sont indépendantes.
    // Le bord est taillé en pans décalés, la clé est érodée par le dessous.
    // [position latérale, voûte, sommet, demi-épaisseur, dévers]
    const cuts=[
      [-58,-9,47,12,1],[-46,-7,53,11,2],[-40,-7,49,9,0],
      [-35,-6,39,10,-1],[-30,-6,35,10,-3],[-25,-4,35,9,-2],
      [-22,6,34,8,-2.4],[-20.6,11,32,7.3,-2],[-18,15.8,31,6,-1.1],
      [-14,18,29,6,-.7],[-13.3,20.4,29,5.7,0],[-8,21.5,30,6.3,.5],
      [-5,23,29,5,1],[-1.9,22.9,27.4,4.4,1.6],[2.1,22,27.9,4.1,2.4],
      [3.7,21.2,28.7,5.3,2.9],[7.9,20.5,28.7,6,3],[11.5,17.6,31,6.8,3.4],
      [14.1,16.7,31.4,6.6,3.8],[16.8,12.6,31,8.2,3.7],[19.3,6.5,28,8.2,3.3],
      [20,-5,27,9.5,3.5],[27,-7,25,10.1,3.7],[29,-6,26,11.3,4.35],
      [33,-5,21,7.8,5],[36,-5,16,9.31,5],[41,-6,13,8.2,3.1],[47,-6,4,7,1.8],[51,-6,-1,3,1]
    ];
    begin('windArch');
    const rock=[0xb9603b,0xcc7444,0xb36b49,0xbb7251,0x9e5738,0xa94831];
    const stations=cuts.map(([z,lo,hi,w,c],i)=>{
      const row=[];
      // Chanfreins aux lèvres, corniche dédoublée près du sommet.
      const edge=[[.29,0],[.71,.006],[.87,.084],[.97,.26],[.91,.43],[.97,.53],[1,.78],[.96,.823],[1.04,.84],[.99,.948],[.85,.99],[.39,1]];
      for(const side of both){
        const list=edge.map(([r,h],j)=>{
          const t=29*i+5*j+side;
          return [c+side*w*(r+.112*(noise(t)-.5)),lo+(hi-lo)*h+(noise(t+1)-.5)*.84,z+.69*(noise(t+4)-.5)];
        });
        row.push(...(side>0?list.reverse():list));
      }
      return row;
    });
    for(let i=1;i<stations.length;i++){
      const p=stations[i-1],q=stations[i];
      for(let j=0;j<p.length;j++){
        const t=(j+1)%p.length;
        const c=[0,23,22,1].includes(j)?0x6d3024:rock[(j+floor(i/3))%6];
        quad(p[j],q[j],q[t],p[t],c,252);
      }
    }
    // Piliers découpés. Le rayon d'une rainure suit le même axe de bas
    // en haut. Les terrasses horizontales ont leur propre inclinaison.
    for(let k=0;k<3;k++)for(const far of [false,true]){
      begin('fin'+k+(far?'Sky':''));
      const ringN=far?7:13,groove=[];
      for(let j=0;j<ringN;j++)groove[j]=.78+noise(k*53+j*7)*.31;
      let prev;
      for(const [h,r] of [[-.21,1.18],[.09,1.06],[.19,.91],[.23,.96],[.46,.91],[.49,.83],
          [.64,.81],[.67,.849],[.68,.918],[.92,.79],[.941,.71],[.958,.772],[1,.63],[1.017,.05]]){
        if(far&&[.19,.23,.46,.64,.67,.92,.941].includes(h))continue;
        const row=[];
        for(let j=0;j<ringN;j++){
          const seed=53*k+71*j,ang=tau*(j+.22*noise(seed-11))/ringN;
          const radius=r*groove[j]*(.98+.069*noise(seed+18*h));
          const py=h+.018*cos(ang+k)+.027*(noise(seed)-.5);
          row.push([radius*cos(ang)+.15*h*sin(k*27),py,radius*sin(ang)+.19*h*cos(k*27)]);
        }
        if(prev)for(let j=0;j<ringN;j++){
          const t=(j+1)%ringN;
          quad(prev[j],row[j],row[t],prev[t],rock[(j+k)%6],252);
        }
        prev=row;
      }
    }
    // Iris et herbes courbées au lieu de triangles verticaux dans l'accotement.
    begin('dryGrass');
    for(let i=0;i<28;i++){
      const u=cos(i*2.4),v=sin(i*2.4),s=.08+.44*noise(i),h=.17+.49*noise(i-7);
      const p=(r,y,t)=>[u*r-v*t,y,r*v+t*u];
      quad(p(s,-.06,.048),p(s,-.06,-.048),p(s+.1,h*.79,-.021),p(s+.1,h*.79,.021),0xa88a49,253);
      quad(p(s+.1,h*.79,.022),p(s+.1,h*.79,-.022),p(s+.29,h,0),null,0xe2b663,253);
      if(i%4===0)oval(u*s,h,v*s,.065,.051,.055,i%3?0xff9923:0xed5746,9,4);
    }
  }
  if(world==='port'){
    const zinc=0x8c989b,blue=0x1b5068,steel=0x434958,orange=0xe47628;
    // Passerelles, paratonnerres, haubans et cabine en porte-à-faux.
    // Tous les points sont relatifs au chariot fixe à 34 m.
    for(const far of [false,true]){
      begin(far?'cargoTrussFar':'cargoTruss');
      for(const side of both){
        const x=side*2.37;
        lattice(x,0,.18,89,2.37,28,steel,.114);
        line([x,2.32,-29.52],[x,15.34,-21],.24,steel);
        line([x,15.34,-21],[x,2.32,-12.14],.24,steel);
        for(const z of [-42,-38,13,25,41])
          line([x,15.22,-21],[x,2.34,z],far?.105:.096,0x3b3738);
        box(x,15.24,-21,1,.68,1,steel);
        box(x,15.8,-21,.32,.41,.32,0xee573c,125);
        if(!far)box(x,.12,0,.75,.19,89,0x272b39);
        box(x,.18,0,.46,.15,89,orange);
        if(far)continue;
        for(let j=0;j<3;j++)box(x+side*.37,.35+.42*j,0,.06,.068,89,orange);
        for(let j=0;j<29;j++)box(x+side*.37,.68,-44+j*3.14,.09,1.22,.088,0xeeb250);
        for(let j=0;j<14;j++){
          const z=-43.7+j*6.36;
          box(x,-.2,z,.47,.43,.79,ink);
          box(x,-.42,z,.396,.14,.72,cream,96);
        }
      }
      box(0,15.19,-21,5.2,.41,.84,steel);
      box(0,15.29,-21,3.89,.16,.92,brass,24);
      box(-3.41,-1.45,-28,2.79,2.55,3.26,orange);
      box(-3.41,-.09,-28,3.26,.19,3.65,dark);
      box(-3.41,-2.74,-28,2.98,.27,3.42,steel);
      for(let j=-1;j<=1;j++){
        box(-4.83,-1.12,-28+j*1.03,.07,1.43,.96,0x78a9bc,13);
        box(-3.41+j*.88,-1.12,-29.66,.82,1.43,.064,0xbcc7aa,25);
      }
      if(!far){
        line([-2.31,2.4,-29],[-4.2,.08,-29],.12,steel);
        line([-2.31,2.4,-27],[-4.2,.08,-27],.12,steel);
        box(-3.8,-2.98,-29,.44,.19,.54,cream,152);
      }
    }
    // Circulations et flexibles hydrauliques autour de la jambe existante.
    for(const far of [false,true]){
      begin(far?'pipingFar':'piping');
      const colors=[steel,orange,0x3a4047,zinc];
      for(let j=0;j<4;j++){
        const x=-.45+j*.29;
        line([x,1.19,-.82],[x,17.71,-.82],j%2?.075:.124,colors[j]);
      }
      for(let j=0;j<7;j++){
        const y=2.63+j*2.32;
        box(0,y,-.8,1.69,.17,.49,dark);
        box(0,y+.028,-1.04,1.38,.065,.028,zinc);
      }
      for(const side of both){
        const x=side*.76;
        box(x,8.8,0,.19,17.58,1.63,0x713f32,3);
        box(x,8.8,-.76,.27,17.63,.22,0x9c5337);
        if(!far)for(let j=0;j<20;j++)box(x,1.03+j*.78,-.883,.079,.079,.094,zinc);
      }
      for(const y of [6.41,12.89]){
        box(0,y,0,2,.29,2.42,steel);
        box(0,y+.19,0,2.1,.053,2.49,brass);
        box(0,y-.22,-1,.59,.12,.29,0xffd792,116);
      }
      box(0,4.34,-1,1.38,1.71,.19,0x1d2529);
      for(const a of both)line([-.41,4.26,-1.12],[.41,4.26+a*.5,-1.12],.089,brass,27);
    }
    // Tuyauterie parallèle au grillage, vannes en fonte et marquages.
    for(const far of [false,true]){
      begin(far?'conduitFar':'conduit');
      for(const i of [-1,0,1]){
        const x=i*9.54;
        box(x,2.53,0,.32,5.07,.38,steel);
        box(x,4.53,0,.36,.25,1.53,zinc);
        line([x,3.62,0],[x,4.53,.62],.071,steel);
        if(!far){
          box(x,1.31,0,.46,2.61,.5,0x93452c);
          for(let j=0;j<3;j++)box(x,1.55+j*.38,0,.49,.14,.54,brass,7);
        }
      }
      for(let j=0;j<3;j++){
        const y=j===2?5.45:4.93,z=j===1?-.44:.32,r=j===0?.28:.161;
        tube([[-10.12,y,z],[10.12,y,z]],r,[zinc,ink,blue][j],2,far?5:8);
        if(far)continue;
        for(let i=-2;i<=2;i++){
          const x=i*4.56;
          tube([[x-.08,y,z],[x+.08,y,z]],r+.073,steel,0,6);
          if(i!==0)tube([[x+.122,y,z],[x+.35,y,z]],r+.012,j===1?orange:cream,2,6);
        }
      }
      if(!far){
        box(-4,3.99,.13,2.43,.85,.18,0x372630);
        for(let i=0;i<5;i++)line([-5.1+i*.43,3.65,.24],[-4.71+i*.43,4.34,.24],.108,brass,11);
        box(-4,4.48,.12,2.82,.19,.54,steel);
        box(-4,4.4,.36,1.7,.082,.13,cream,77);
        ring(3,4.99,.86,.31,.31,.053,orange,5,false,14);
        for(let i=0;i<4;i++)line([3,4.99,.86],[3+.33*sin(i*PI/2),4.99+.33*cos(i*PI/2),.86],.041,copper);
      }
    }
    begin('bridgeDeck');
    box(0,23.9,0,16.3,.56,25.3,cream);
    box(0,25.79,0,17.1,.45,25.9,zinc);
    box(0,24.92,0,15.91,1.43,24.98,ink);
    for(let j=0;j<17;j++)for(const v of both)
      box(7.99*v,24.89,1.41*(j-8),.095,1.24,1.29,j%6===2?0xffc58e:0x5592b2,j%6===2?51:13);
    for(let j=0;j<10;j++)box(-6.98+j*1.548,24.88,-12.524,1.43,1.25,.105,j%3?0x617982:0xffc58e,23);
    for(let i=0;i<3;i++){
      box(0,17+i*2.8,-11.51,14.83,.43,1.38,zinc);
      box(0,18+i*2.8,-12.18,14.8,.11,.11,cream);
    }
    box(4,30.5,0,.42,9.69,.42,cream);
    box(4,34,0,.96,.22,6.1,cream);
    box(4,35.54,0,.38,.54,.38,0xff7326,133);
    box(4,27.9,0,2.4,.39,4.28,zinc);
    begin('radar');
    box(0,.56,0,.33,1.14,.33,zinc);
    box(0,1.18,0,5.46,.32,.55,cream,13);
    for(const s of both)box(s*2.66,1.18,0,.22,.36,.58,orange);
  }
  if(world==='cote'){
    const sea=0x1c999c,melon=0xe65139,canvas=0xfff4da,wood=0x99603e;
    // À plus de 50 m, une chaise occupe moins de sept pixels de large.
    // Conserver les vides entre les pieds et l'arrondi du dossier.
    begin('bistroSky');
    for(const j of both){
      line([-.49,-.51,j*.41],[.4,.035,j*.39],.054,wood);
      line([.46,-.51,j*.39],[-.41,.42,j*.39],.054,wood);
    }
    box(0,-.02,0,.89,.116,.91,0xad7545);
    box(-.45,.35,0,.096,.27,.86,0xa06840);
    begin('cafeSky');
    line([0,-.5,0],[0,.52,0],.096,ink);
    for(let i=0;i<8;i++){
      const top=(j,y)=>[.5*cos(j*PI*.25),y,.5*sin(j*PI*.25)];
      quad(top(i,.38),top(i,.49),top(i+1,.49),top(i+1,.38),cream);
      quad(top(i,.49),top(i+1,.49),[0,.49,0],null,cream);
    }
    // Les nacelles ont désormais une coque arrondie et deux garde-corps.
    for(const far of [false,true]){
      begin(far?'basketFar':'basket');
      const n=far?6:16;
      function pt(i,y,r){
        const a=tau*i/n;
        return [cos(a)*1.07*r,y,sin(a)*1.34*r];
      }
      for(let j=0;j<n;j++){
        for(const [a,r,b,q,clr,e] of [[-1.43,.74,-1.19,.91,copper,0],[-1.19,.91,-.72,1,sea,255],
            [-.72,1,-.63,1.02,canvas,9],[.08,1.16,.29,.67,sea,255],[.29,.67,.38,.08,canvas,7]]){
          quad(pt(j,a,r),pt(j+1,a,r),pt(j+1,b,q),pt(j,b,q),clr,e);
        }
        if(!(j%Math.ceil(n/4)))line(pt(j,-.65,1),pt(j,.11,1),.052,wood);
        if(!far)line(pt(j,-.31,1),pt(j+1,-.31,1),.037,canvas);
      }
      if(!far)box(0,-1.43,0,1.56,.11,1.39,wood);
      box(0,-1,0,1.17,.76,1.58,ink);
      if(!far)for(const s of both){
        oval(.27*s,-.28,.21,.135,.158,.13,0xaf6642,0,6);
        oval(.27*s,-.61,.21,.22,.27,.24,s>0?0xe76535:0x41a3bd,0,6);
      }
    }
    // Le bâtiment d'embarquement est attaché au même axe que la roue.
    // Galerie couverte sur pilotis, guichets et frise d'ampoules.
    for(const far of [false,true]){
      begin(far?'vistaPierFar':'vistaPier');
      const board=0x9d654e;
      box(0,1.88,7.68,34,.43,5,board);
      box(0,2.08,10.22,34,.31,.23,0xa06345);
      for(let j=-8;j<=8;j++){
        const x=j*2.02;
        if(j%2===0){
          line([x,-3,9.63],[x,2,9.63],.31,wood);
          if(j<8){
            line([x,-1.4,9.63],[x+4.04,1.7,9.63],.122,board);
            line([x,1.7,9.63],[x+4.04,-1.4,9.63],.122,board);
          }
        }
        box(x,3.76,9.78,.16,3.57,.18,canvas);
        box(x,2.78,9.85,.29,1.48,.32,j%3?sea:melon);
        box(x,5.31,9.94,1.99,.54,.38,canvas);
        box(x,5.1,9.93,2.01,.127,.49,melon);
        if(j===-8||j===8||j===-2||j===2){
          line([x,5.39,8.15],[x,9.55,8.15],.072,cream);
          quad([x,8.35,8.15],[x+2.13,8.24,8.37],[x,9.44,8.15],null,j>0?melon:sea,8);
        }
        if(far)continue;
        for(let i=0;i<4;i++)oval(x-.78+i*.51,5.28,10.25,.068,.072,.069,0xffb752,116,4);
        if(j%2)for(let i=0;i<3;i++)box(x-.71+i*.68,3.39,7.19,.51,1.86,.32,[melon,sea,brass][i],7);
      }
      for(let i=-17;i<17;i++){
        const x=i;
        quad([x,6.74,6],[x+1,6.74,6],[x+1,5.64,10.46],[x,5.64,10.46],i%2?canvas:melon,4);
        quad([x,6.74,6],[x+1,6.74,6],[x+1,5.64,3.19],[x,5.64,3.19],i%2?canvas:melon,4);
      }
      for(const s of both){
        box(8*s,3.34,6.97,8.2,2.83,.28,ink);
        box(8*s,2.67,7.7,8,1.29,1.2,sea);
        box(8*s,3.32,7.7,8.1,.1,1.48,cream);
      }
      ring(0,6.5,10.17,1.61,1.61,.097,cream,48,false,20);
      oval(0,6.5,10.13,1.53,1.53,.16,sea,6,12);
      for(let i=0;i<6;i++)box(0,6.24+i*.19,10.32,2*Math.sqrt(1.09-.033*i*i),.141,.09,0xffb734,50);
    }
    // Paille du toit, avec quatre rangées de fibres taillées à la main.
    for(const far of [false,true]){
      begin(far?'thatchFar':'thatch');
      const n=far?12:64;
      for(let i=0;i<n;i++){
        const uv=(j,t)=>[.52*t*cos(tau*j/n),.5-t*.993-(t>.98?.094*noise(j):0),.52*t*sin(tau*j/n)];
        const rows=far?1:4;
        for(let k=0;k<rows;k++){
          const r=(k+.068)/rows,h=(k+1.17)/rows;
          const v=uv(i,h),w=uv(i+1,h);
          v[1]+=.053;w[1]+=.053;
          const hue=[0x9c582a,0xc58f4a,0xebbc72,0xdda958,0xba7934,0x9a6436];
          const color=far?0xc68a4b:hue[floor(noise(i*9+k)*6)];
          quad(uv(i,r),uv(i+1,r),w,v,color);
          if(!far&&k===3)quad(v,w,uv(i+.54,h+.058*noise(i)),null,color);
        }
      }
      oval(0,.51,0,.066,.056,.066,0x906044,0,8);
    }
    // Petits objets groupés autour des vrais pieds de parasol.
    for(let j=0;j<3;j++){
      begin('picnic'+j);
      const c=[0xd3412f,0x2186a6,0xeb9935][j];
      box(0,.203,0,.51,.39,.39,c);
      box(0,.396,0,.543,.091,.42,cream);
      box(0,.296,.204,.073,.105,.044,ink);
      tube([[-.274,.23,0],[-.28,.495,.11],[.28,.495,.11],[.274,.23,0]],.019,canvas,1,4);
      tube([[.26,.119,.31],[.26,.18,.31,.208],[.26,.25,.31,.147],[.26,.37,.31,.11]],.203,0xe2be84,0,10);
      oval(.26,.369,.31,.113,.036,.107,0xd59d4e,0,8);
      tube([[.26,.22,.31],[.26,.257,.31]],.165,c,0,10);
      for(const s of both){
        tube([[-.24*s,.074,-.32],[-.24*s,.074,-.73]],.082,s<0?sea:melon,4,8);
      }
      if(j!==2){
        const p=(a,b)=>[.67+.244*sin(b)*cos(a),.228+.244*cos(b),.02+.244*sin(b)*sin(a)];
        for(let i=0;i<8;i++)for(let k=0;k<6;k++){
          const a=i*PI/4,b=k*PI/6,t=a+PI/4,h=b+PI/6;
          const col=i%2?canvas:[sea,melon,brass,sea][i/2];
          if(k===5)quad(p(a,b),p(a,h),p(t,b),null,col,248);
          else quad(p(a,b),p(a,h),p(t,h),k===0?null:p(t,b),col,248);
        }
      }
    }
    // Frondes divisées autour d'une nervure. Hauteur libre au pied des mâts.
    for(const far of [false,true]){
      begin(far?'fanPalmFar':'fanPalm');
      const n=far?6:11;
      for(let j=0;j<n;j++){
        const a=j*2.399,dx=cos(a),dz=sin(a);
        const h=1.18+noise(j+2)*1.22,r=1.07+noise(j+45)*.73;
        const p=(u,t)=>[dx*u*r-t*dz,h*(1.89*u-u*u*1.29)+.21-Math.abs(t)*.21,dz*u*r+t*dx];
        const c=[0x476c38,0x7c8f34,0x26533c,0x577937][j%4];
        const steps=far?3:8;
        for(let k=0;k<steps;k++){
          const u=k/steps,v=(k+1)/steps;
          const width=.25*(.13+sin(.5*PI*(u+v)));
          for(const s of both)quad(p(u,0),p(u+.036,width*s),p(v,width*.88*s),p(v,0),c,253);
        }
      }
      line([0,-.05,0],[0,.4,0],.18,wood);
    }
    // Lisses bleu-vert et pots en céramique du parapet existant.
    begin('rim');
    box(0,.56,0,11.79,.095,.419,canvas);
    for(const s of both){
      box(0,.37,s*.166,11.64,.137,.03,sea);
      box(0,.259,s*.166,11.64,.046,.024,0x185073);
      for(const x of [-5.52,5.52])box(x,.25,0,.35,.63,.45,canvas);
    }
    begin('tiki');
    for(let j=0;j<6;j++){
      const x=-1.49+j*.5;
      const color=[0x7a3926,0x72b49f,0xeb9137][j%3];
      line([x,1.13,-1.62],[x,1.39,-1.62],.062,color,5);
      line([x,1.34,-1.62],[x,1.46,-1.62],.027,color);
      oval(x,1.36,-1.27,.125,.14,.13,j%2?0xcb8344:0x92a546,1,6);
    }
    for(const s of both){
      for(let j=0;j<18;j++)box(j*.185-1.56,.56,s*1.73,.116,1.02,.14,j%3?wood:copper);
      fan(2.17*s,0,-2.07,1.52,22,[0x357658,0x759538,0x398156]);
    }
  }
  if(world==='neon'){
    begin('suspension');
    for(const z of [-14.23,13.11]){
      line([0,11.15,z],[0,10.62,0],.029,ink,2);
      line([0,10.61,z*.27],[.23,7.88,z*.27],.018,0x687889,7);
    }
    // Sculpture suspendue. La peau est faite de fuseaux tendus entre les
    // nervures, liseré bleu sur le bord d'attaque et touches de corail.
    for(const far of [false,true]){
      begin(far?'rayFar':'ray');
      const sections=far?8:18,ribs=far?3:7;
      function point(v,t,side,dy=0){
        const dz=v*6.1;
        const front=-2.09+2.1*v**1.8+.14*cos(v*tau);
        const rear=2.86-2.81*v**.53;
        const y=.46*cos(v*5.6)+1.38*v**3+.53*(1-v)*sin(PI*t)-.32*t;
        return [front+(rear-front)*t,y+dy,side*dz];
      }
      for(const side of both){
        for(let i=0;i<sections;i++){
          const u=i/sections,v=(i+1)/sections;
          for(let j=0;j<ribs;j++){
            const a=j/ribs,b=(j+1)/ribs;
            const hue=[0x2587c4,0x3357a3,0x494796,0x80346f,0xc63e78,0xf65482,0xff875e];
            quad(point(u,a,side),point(v,a,side),point(v,b,side),point(u,b,side),hue[Math.floor(a*7)],239);
          }
          if(!far&&i%2===1){
            const path=[];
            for(let j=0;j<=ribs;j++)path.push(point(u,j/ribs,side,-.033));
            tube(path,.022,u<.36?cream:0x84caff,240,4);
            for(let j=0;j<4;j++){
              const p=point(u+.034,j*.083+.19,side,-.046);
              oval(...p,.044,.047,.058,cream,240,4);
            }
          }
        }
        for(const t of [0,1]){
          const path=[];
          for(let j=0;j<=sections;j++)path.push(point(j/sections,t,side,-.018));
          tube(path,t?.041:.065,t?pink:aqua,240,far?4:6);
        }
        tube([[-1,.33,side*.57],[-2.31,.16,side*.71],[-2.97,-.59,side*.96],[-3.24,-.77,side*1.21]],.109,0x62eaff,240);
        oval(-1.89,.18,side*.85,.28,.19,.17,ink,239);
        oval(-2.08,.13,side*.89,.15,.115,.12,brass,240);
      }
      tube([[1.9,.39,0,.21],[3.4,.2,0,.14],[5,.43,-.8,.091],[6.53,.93,-1.24,.066],[8.16,1.13,-.9,.046],[10.8,1.11,.8,.02]],0,pink,240);
    }
    // Les attaches suivent une chaînette. Les ampoules ont deux tailles.
    for(const far of [false,true]){
      begin(far?'spanFar':'span');
      const knots=[];
      for(let i=0;i<=36;i++){
        const u=i/36,y=10.81-7.83*u*(1-u),z=u*27.36-14.23;
        if(!far || !(i%4))knots.push([0,y,z]);
        if(i<3||i>33||!(i%2))continue;
        const a=i%4===1,r=a?.135:.221,h=y-(a?.34:.48);
        if(!far){
          line([0,y,z],[0,h,r*.04+z],.019,dark);
          box(0,h+r,z,.2,.09,.23,dark);
          box(0,h-r,z,.12,.11,.17,copper,16);
        }
        if(far)quad([0,h+r,z],[0,h,z+r],[0,h-r,z],[0,h,z-r],a?0xff9970:0xffbf65,a?94:120);
        else oval(0,h,z,r,r*1.16,r,a?0xff9970:0xffbf65,a?95:122,6);
      }
      tube(knots,.039,ink,2,4);
    }
    for(const far of [false,true]){
      begin(far?'viaductFar':'viaduct');
      for(const s of both){
        const x=7.1*s;
        box(x,9.52,0,.39,.76,13.78,0x23283d,5);
        box(x,9.13,0,.63,.121,13.8,0x424457,4);
        for(const z of [-5.5,5.5])box(x,9.03,z,.13,.067,1.92,0x79e3f4,101);
      }
      box(0,10.34,-7.057,20.36,.23,.29,0x393148,5);
      box(0,11.53,-7.023,20.29,.28,.51,0x3b425d,7);
      for(let i=-2;i<=2;i++)box(i*4,10.89,-7.18,.25,1.4,.16,0x6e738c,8);
      if(far)continue;
      for(let j=0;j<6;j++){
        const z=j*1.7-4.25;
        box(0,9.82,z,20.36,.31,.14,0x132132);
        box(0,9.66,z,20.36,.054,.29,0x43506c,6);
      }
      for(const d of [-1,1]){
        line([-10,9.68,d*6.27],[10,9.68,d*6.27],.122,copper,5);
        for(let j=0;j<4;j++)box(j*5-7.5,9.72,d*6.27,.19,.43,.39,dark);
      }
    }
    // Hublots en émail sur les piles du viaduc avec cerclage métallique.
    begin('column');
    for(const y of [.24,.53,3.17,7.67,8.45])box(0,y,0,1.33,.16,1.33,0x27344b,9);
    for(const s of both){
      box(s*.644,1.87,0,.1,2.8,1.27,0x173544,10);
      for(let j=0;j<5;j++)box(s*.702,1.87,j*.239-.48,.068,2.61,.037,0x497380,11);
      line([0,6.85,s*.44],[0,8.65,s*2.03],.19,0x363c53,6);
      box(s*.62,5.42,.61,.109,4.18,.11,0x299fa5,23);
    }
    box(0,3.24,0,1.36,.056,1.36,0xea7950,54);
    // Carte rétroéclairée et casiers à boissons sur les piliers du quai.
    for(const far of [false,true]){
      begin(far?'vendFar':'vend');
      box(0,1.29,.06,1.44,2.56,.55,0x283843,7);
      box(0,.32,-.24,1.46,.45,.091,0x9e2832,11);
      box(0,1.68,-.237,1.32,1.54,.061,0x73b5c3,43);
      box(0,2.48,-.28,1.36,.047,.13,cream,123);
      box(0,.74,-.24,1.24,.26,.07,ink);
      for(let z=0;z<4;z++){
        const h=1.03+.359*z;
        box(0,h,-.31,1.34,.052,.087,dark);
        if(far)continue;
        for(let j=-3;j<=3;j++){
          const x=.177*j;
          const c=[0x29bb81,0x08a8b7,0xb73447,0xfd9841,cream][(j+5+z*3)%5];
          box(x,h+.174,-.291,.149,.261,.076,c,13);
          box(x,h+.22,-.338,.139,.052,.031,cream,23);
          box(x,h+.028,-.37,.089,.043,.022,j===1?pink:aqua,78);
        }
      }
    }
    // Vitrines verticales. On dessine la trame LED dans le GPU, avec
    // la même cadence d'animation pour une enseigne et son liseré.
    for(let j=0;j<3;j++){
      begin('cinema'+j);
      const color=[0xff6979,0x52ecff,0xf4b564][j];
      for(const y of [-1.91,1.91])box(0,y,-.56,.24,.16,2.04,dark);
      box(0,0,0,.49,5.46,2.71,dark,6);
      for(const v of both){
        const x=v*.26;
        quad([x,-2.58,-1.23],[x,-2.58,1.23],[x,2.58,1.23],[x,2.58,-1.23],color,236+j);
        for(const h of [-2.637,2.637])box(x,h,0,.08,.045,2.6,color,81);
      }
      box(0,0,1.36,.094,5.39,.091,color,88);
    }
  }
}
