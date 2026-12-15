import { CONDUCTORS, PIN_Y } from './powerlines.js';
import { souvenirs } from './souvenirs.js';

// Détails instanciés du quartier courant. Une géométrie par famille, dans
// le même format compact que les meubles (14 octets, indices sur 16 bits).
export function architecture(world) {
  const records=[], offsets={};
  let points,indices;
  const PI=Math.PI, TAU=2*PI;
  function start(key){
    points=[];indices=[];
    const model={key,points,indices};
    records.push(model);
    return model;
  }
  function quad(a,b,c,d,color,glow=0){
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],l=c[0]-a[0],m=c[1]-a[1],n=c[2]-a[2];
    const x=v*n-w*m,y=w*l-u*n,z=u*m-v*l,k=127/Math.hypot(x,y,z);
    if(!Number.isFinite(k))return;
    const i=points.length;
    for(const p of [a,b,c])points.push([p,x*k,y*k,z*k,color,glow]);
    indices.push(i,i+1,i+2);
    if(d){points.push([d,x*k,y*k,z*k,color,glow]);indices.push(i,i+2,i+3);}
  }
  // Caisson à dos ouvert encastré dans la maçonnerie.
  function panel(x,y,z,w,h,d,c,light=0){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
    const A=[l,b,f],B=[r,b,f],C=[r,t,f],D=[l,t,f];
    quad(A,B,C,D,c,light);
    if(!d)return;
    quad(D,C,[r,t,k],[l,t,k],c);
    quad(A,B,[r,b,k],[l,b,k],c);
    quad(A,D,[l,t,k],[l,b,k],c);
    quad(C,B,[r,b,k],[r,t,k],c);
    if(k>.01||z<0)quad([l,b,k],[l,t,k],[r,t,k],[r,b,k],c);
  }
  function tier(x,y,z,w,d,h,t,c,light=0){
    const left=x-w/2,right=x+w/2;
    const outline=[[left+t,z-d/2],[right-t,z-d/2],[right,z-d/2+t],[right,z+d/2-t],
      [right-t,z+d/2],[left+t,z+d/2],[left,z+d/2-t],[left,z-d/2+t]];
    for(let k=0;k<8;k++){
      const [a,b]=outline[k],[u,v]=outline[(k+1)%8];
      quad([a,y,b],[u,y,v],[u,y+h,v],[a,y+h,b],c,light);
    }
    const at=i=>[outline[i][0],y+h,outline[i][1]];
    quad(at(0),at(1),at(4),at(5),c);
    quad(at(1),at(2),at(3),at(4),c);
    quad(at(5),at(6),at(7),at(0),c);
  }
  const steel=0x343940,gold=0xb88c51,cream=0xf6dfb2;
  // Un modèle de cinq mètres pour chaque travée. Les platines et les
  // catadioptres disparaissent avec leurs montants respectifs.
  const railTone=({neon:0x859eb2,cote:0xe8d8bc,canyon:0xb9aa92,port:0xdd9c40})[world]||0x8f9394;
  const enamel=world==='neon'?0x6ce4fa:world==='cote'?0x1c797a:0xeb5523;
  for(const far of [false,true]){
    start(far?'roadRailFar':'roadRail');
    for(const j of [-1,0,1]){
      const x=j*2.438;
      panel(x,.48,-.006,.087,.955,.104,steel);
      if(!far) {
        tier(x,.012,0,.19,.21,.095,.032,0x66594a);
        tier(x,.736,0,.107,.129,.103,.018,enamel,world==='neon'?47:5);
        for (const sg of [-1,1]) panel(x,.635,.058*sg,.034,.037,.016,0xcac3b4);
      }
    }
    panel(0,.95,-.002,5.016,.092,.137,railTone);
    panel(0,.48,-.002,5.016,.059,.088,railTone);
    if(!far) {
      panel(0,.876,-.005,5.01,.043,.101,steel);
      panel(0,.994,-.002,5.016,.012,.101,world==='neon'?enamel:0xead9be,world==='neon'?24:0);
      for(const j of [-2,-1,1,2])panel((j-.5*Math.sign(j))*1.21,.45,0,.035,.875,.052,railTone);
    }
  }
  if(world==='neon'||world==='cote'){
    const night=world==='neon',stone=night?0x394659:0xf5dfb8;
    const dark=night?0x192333:0x67483a;
    const trim=night?0x97b2ba:0xb97648;
    const lamp=night?0xffdfa0:0xf3d097;
    // Chaque baie conserve sa vitre d'origine. Le vitrage peut éclater et
    // l'intérieur continue de se déplacer selon le point de vue.
    for(const far of [false,true]){
      start('showcase'+(far?'Far':''));
      for(const side of [-1,1]){
        panel(side*.47,1.36,.053,.053,2.55,.159,dark);
        panel(side*.47,1.42,.16,.029,2.23,.116,stone);
        panel(side*.47,2.39,.193,.055,.116,.2,trim);
        panel(side*.47,.39,.184,.054,.47,.203,stone);
        if(far){
          panel(side*.47,1.77,.324,.018,.568,0,lamp,night?70:9);
        }else{
          panel(side*.47,1.52,.225,.011,1.61,.019,trim);
          panel(side*.47,1.76,.254,.033,.72,.063,dark);
          panel(side*.47,1.77,.30,.018,.568,.045,lamp,night?70:9);
          for(const y of [1.47,2.067])panel(side*.47,y,.30,.025,.05,.083,gold);
        }
      }
      panel(0,.255,.143,.96,.13,.345,dark);
      panel(0,.326,.179,.966,.067,.328,trim);
      panel(0,2.499,.157,.978,.155,.349,stone);
      panel(0,2.402,.287,.909,.036,.132,lamp,night?38:5);
      if(!far){
        panel(0,2.119,.068,.923,.064,.159,dark);
        for(let j=-3;j<=3;j++)panel(j*.129,2.263,.079,.009,.258,.057,trim);
      }
    }
    // Balcons cintrés des hôtels et restaurants. Le chant de dalle passe
    // devant la façade, les baies restent visibles entre les barreaux.
    for(const far of [false,true]){
      start('bow'+(far?'Far':''));
      const slices=far?6:14;
      const edge=(i,y,z=0)=>{
        const a=(i/slices-.5)*PI;
        return [.421*Math.sin(a),y,.158+.805*Math.cos(a)+z];
      };
      for(let i=0;i<slices;i++){
        const band=(y,h,c,light=0,z=0)=>quad(edge(i,y,z),edge(i+1,y,z),edge(i+1,y+h,z),edge(i,y+h,z),c,light);
        const l=edge(i,.218),r=edge(i+1,.218);
        quad(l,r,[r[0],.218,-.009],[l[0],.218,-.009],dark);
        quad(edge(i,.044),edge(i+1,.044),[r[0],.044,-.009],[l[0],.044,-.009],stone);
        band(.044,.174,stone);band(.218,.063,trim);
        band(1.13,.073,trim,night?8:0);band(.883,.04,dark);
        const a=edge(i,.26),b=edge(i,1.17),dx=.005;
        quad(a,[a[0]+dx,a[1],a[2]+.018],[b[0]+dx,b[1],b[2]+.018],b,dark);
        if(!far){band(.11,.039,night?0xef80ac:cream,night?21:0,.009);band(.64,.029,trim);}
      }
      for(const side of [-1,1]){
        panel(.419*side,.142,.07,.017,.196,.196,stone);
        panel(.419*side,1.16,.08,.011,.066,.164,trim);
      }
    }
    // Stores demi-corbeille festonnés. Les couleurs de toile sont teintées
    // par instance, les nervures se resserrent vers la fenêtre.
    start('shell');
    const edge=(u,t)=>{
      const a=(u/10-.5)*PI,b=t*PI*.5;
      return [.369*Math.sin(a),2.08+.507*Math.cos(a)*Math.cos(b),.084+.794*Math.cos(a)*Math.sin(b)];
    };
    for(let k=0;k<10;k++){
      const alpha=k%3===0?250:251;
      for(let j=0;j<4;j++){
        const a=edge(k,j*.25),b=edge(k+1,j*.25),c=edge(k+1,(j+1)*.25),d=edge(k,(j+1)*.25);
        if(k===0)quad(a,b,c,null,cream,alpha);
        else if(k===9)quad(a,b,d,null,cream,alpha);
        else quad(a,b,c,d,cream,alpha);
      }
      for(let j=0;j<2;j++){
        const a=edge(k+.5*j,1),b=edge(k+.5*(j+1),1);
        quad(a,b,[b[0],j?1.996:1.922,b[2]],[a[0],j?1.922:1.996,a[2]],cream,alpha);
      }
    }
    // Coiffes en retrait, découpées sur le ciel. Éviter les mâts centraux.
    start('lanternRoof');
    for(const [w,h,y]of [[.82,1.13,0],[.67,1.37,1.19],[.53,.89,2.62]]){
      tier(0,y,0,w,w*.89,h,.073,dark);
      tier(0,y+h-.16,0,w+.011,w*.89+.011,.17,.075,stone);
      tier(0,y+h+.01,0,w,w*.89,.05,.071,night?0x71c4df:trim,night?29:0);
    }
    tier(0,3.56,0,.34,.29,.31,.05,trim);
    for(const x of [-.19,.19]){
      tier(x,1.12,0,.04,.04,3.11,.008,trim);
      tier(x,4.23,0,.017,.017,2.42,.004,dark);
      tier(x,6.65,0,.018,.018,.13,.004,0xf98852,night?75:0);
    }
    start('finial');
    for(const j of [-2,-1,0,1,2]){
      const h=2.48-.52*Math.abs(j);
      panel(j*.17,h*.5,.02,.158,h,.32,stone);
      panel(j*.17,h*.5,.193,.028,h-.16,.091,night?0x83ccdf:trim,night?24:0);
      panel(j*.17,h,.046,.167,.066,.472,gold);
    }
    // Écrans solaires à large pas sur les flancs des tours.
    start('gallery');
    for(const s of [-1,1]){
      panel(0,.095,s*.502,.92,.19,.014,dark);
      panel(s*.502,.095,0,.014,.19,.957,dark);
      panel(0,.202,s*.506,.937,.095,.023,stone);
      panel(s*.506,.202,0,.023,.095,.964,stone);
    }
  }
  if(world==='port'){
    // Clôture de quai. Platines, platelage, montants, lisse et rail jaune.
    start('dockFence');
    for(const x of [-2.435,2.435]){
      panel(x,1.23,0,.096,2.45,.117,steel);
      tier(x,.012,0,.21,.22,.36,.034,0x77726b);
      tier(x,2.423,0,.144,.157,.055,.024,gold);
      for (const y of [.66,.93])panel(x,y,.06,.10,.108,.032,0xffaa39,8);
    }
    panel(0,.094,.037,5,.176,.127,steel);
    panel(0,2.385,.038,5,.091,.101,0x77716d);
    panel(0,.853,.027,5,.065,.115,0xce8739);
    // La nappe arrachée garde ses ajours et se replie en trois pans.
    start('tornMesh');
    const buckle=(u,v)=>[u-.5,v-.5-.12*Math.sin(4.2*u)*v*v,
      .27*Math.sin(6*u+1.4*v)+.19*Math.max(0,1.-4*Math.abs(u-.62))];
    for(const side of [-1,1])for(let j=-6;j<15;j++){
      const at=v=>(j+side*6*v)/9;
      for(let k=0;k<6;k++){
        const a=k/6,b=(k+1)/6,x=at(a),z=at(b),w=.005;
        if (Math.min(x,z)<-.02 || Math.max(x,z)>1.02) continue;
        quad(buckle(x-w,a),buckle(x+w,a),buckle(z+w,b),buckle(z-w,b),0xaaa9a4);
      }
    }
    start('floodlights');
    panel(0,22.72,0,4.53,.22,2.61,steel);
    for(const s of [-1,1]){
      for(let j=-2;j<=2;j++)panel(j*.961,23.31,s*1.19,.052,.976,.055,steel);
      panel(0,23.78,s*1.19,4.117,.068,.085,0xd29742);
      for(let j=-2;j<=2;j++){
        panel(j*.66,24.43,s*.404,.65,.91,.944,steel);
        panel(j*.66,24.42,s*.893,.532,.697,.065,0xffefbd,72);
      }
      panel(s*.369,11.48,0,.043,22.96,.071,steel);
    }
    for(let k=0;k<34;k++)panel(0,.52+k*.648,.359,.826,.033,.058,0x555558);
    start('containerVents');
    panel(0,.992,.102,2.013,1.94,.34,0xcec6a5);
    panel(0,1.209,.313,1.61,.923,.131,steel);
    for(let i=0;i<6;i++)panel(0,.87+i*.14,.4,1.62,.059,.087,0x887f71);
    panel(0,.412,.304,1.67,.276,.078,0x50473f);
    panel(.659,.412,.353,.17,.077,.04,0x90e9a8,33);
  }
  if(world==='canyon'){
    // Lames de bois ajourées, traverses et tôles de protection des pieds.
    // Les dimensions sont normalisées dans les boîtes du mobilier existant.
    start('timberRoof');
    for(let j=0;j<16;j++){
      panel((j-7.5)*.0625,.126,0,.061,.737,.99-.009*(j%3),
        [0x956445,0x845c3c,0x745036,0x916341,0xb4825b][j%5]);
    }
    for(const side of [-1,1]){
      panel(0,-.56,side*.39,.988,.79,.038,0x4c3528);
      panel(side*.462,-.51,0,.025,.63,.951,0x73533b);
    }
    start('timberPost');
    tier(0,-.5,0,.92,.91,1,.12,0x785234);
    for(const y of [-.496,.398])tier(0,y,0,1.1,1.09,.081,.12,0x3c3631);
    for(const y of [-.432,.421])tier(0,y,0,1.15,1.14,.008,.12,0x926e47);
    start('insulators');
    for(const z of CONDUCTORS){
      panel(0,.157,z,.071,.398,.071,steel);
      for(let j=0;j<3;j++)tier(0,.11+.083*j,z,.244,.204,.061,.044,j===2?0x89a196:0x476455);
      tier(0,PIN_Y-.031,z,.157,.105,.065,.02,0x372e24);
    }
    for(const side of [-1,1]){
      for(const x of [-.094,.094])
        quad([x,-1.12,0],[x,-1.02,0],[x,-.089,side*1.14],[x,-.089,side*1.24],0x4a3930);
      panel(side*.11,.025,0,.025,.11,3.17,0x644329);
    }
    for(const h of [-1.12,-.27,.29])tier(0,h,0,.328,.328,.074,.043,steel);
    tier(0,-1.19,.325,.563,.546,.842,.11,0x7d7666);
    for(const y of [-1.2,-.51])panel(0,y,.315,.605,.055,.591,steel);
    // Touffes en répartition phyllotaxique. Le pied s'enfonce légèrement
    // dans le sol. Les feuilles se recourbent et projettent leur propre ombre.
    for(const far of [false,true]){
      start('sage'+(far?'Far':''));
      const palette=[0x645032,0xa09962,0xb6894d,0x918057,0xb29d65,0x6f744d];
      for(let i=0;i<(far?19:54);i++){
        const a=i*2.399963,dx=Math.cos(a),dz=Math.sin(a);
        const h=.19+.39*(.5+.5*Math.sin(a*6.7));
        const bend=.26+.22*Math.cos(a*1.36);
        const w=far?.086:.044;
        const at=(r,height,f)=>[dx*r-dz*f,height,dz*r+dx*f];
        const A=at(.056,-.055,-w),B=at(.056,-.065,w);
        const C=at(bend*.63,h*.78,w*.63),D=at(bend*.63,h*.78,-w*.63);
        const tip=at(bend,h-.11*bend,0);
        if(far)quad(A,B,tip,null,palette[i%6]);
        else{
          quad(A,B,C,D,palette[(i+1)%6]);
          quad(D,C,tip,null,palette[i%6]);
          if(i%5===1){
            const x=bend*dx,y=h-.11*bend,z=bend*dz;
            quad([x-.024,y,z],[x+.024,y,z],[x,y+.133,z+.025],null,0xd3b46d);
          }
        }
      }
    }
    start('talus');
    const tone=[0xb2724f,0x8d4e3d,0xcb8759,0x9e553b];
    for(let i=0;i<24;i++){
      const a=2.399963*i,x=Math.cos(a)*i*.107,z=Math.sin(a)*i*.059;
      const h=.10+.32*(1-i/24)*(.59+.41*Math.cos(3*a));
      const stone=(k,t)=>{
        const f=k*TAU/5+a,rr=h*(1-.47*t)*(.9+.13*Math.sin(4*f));
        return [x+1.77*rr*Math.cos(f)+h*.56*t,-.097+h*t*(1+.23*Math.cos(f)),z+rr*Math.sin(f)];
      };
      for(let k=0;k<5;k++){
        quad(stone(k,0),stone(k+1,0),stone(k+1,1),stone(k,1),tone[i%4]);
        quad(stone(k,1),stone(k+1,1),[x+.56*h,h-.085,z],null,tone[(i+1)%4]);
      }
    }
  }
  souvenirs(world,start,quad,panel);
  let size=0;
  for(const m of records){offsets[m.key]=size;size+=20+14*m.points.length+2*m.indices.length;}
  const data=new ArrayBuffer(size),v=new DataView(data);
  for(const {key,points,indices} of records){
    let k=offsets[key];
    v.setUint32(k,points.length,true);v.setUint32(k+4,indices.length,true);
    const ext=[.001,.001,.001];
    for(const [p] of points)for(let j=0;j<3;j++)ext[j]=Math.max(ext[j],Math.abs(p[j]));
    for(const j of [0,1,2])v.setFloat32(k+8+j*4,ext[j],true);
    k+=20;
    for(const [p,nx,ny,nz,c,a]of points){
      for(let j=0;j<3;j++)v.setInt16(k+2*j,Math.round(32767*p[j]/ext[j]),true);
      v.setInt8(k+6,nx);v.setInt8(k+7,ny);v.setInt8(k+8,nz);
      v.setUint8(k+9,c>>16);v.setUint8(k+10,c>>8);v.setUint8(k+11,c);
      v.setUint8(k+12,a);k+=14;
    }
    for(const i of indices){v.setUint16(k,i,true);k+=2;}
  }
  return {data,offsets};
}
