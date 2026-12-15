// Habillage visuel uniquement. Les objets suivent les mêmes repères que
// leurs supports, sans écrire dans les tableaux du monde ou de la casse.
import { MX } from './mondes.js';
import { MONDE } from './monde.js';
import { visible } from './visibility.js';

const {sin,cos,PI,floor}=Math;
const world=MONDE.id;
const noise=i=>{const x=sin(i*43.109+25.81)*9867.219;return x-floor(x)};
const junction=s=>Math.abs(s-Math.max(1,Math.round(s/MONDE.JCT))*MONDE.JCT);
export function populateLife(set,w,b0,b1){
  const B=w.boxes;
  set.living=[];
  if(world==='neon'){
    // Accrocher les câbles aux vrais piliers, y compris à la coupure
    // entre deux quartiers de 120 m et à la sortie des virages.
    const poles=[];
    for(let i=0;i<w.nBoxes*16;i+=16){
      if(B[i+7]===6 && B[i+13]===16 && Math.abs(B[i+5]-9.9)<.02)poles.push(i);
    }
    poles.sort((a,b)=>B[a+12]-B[b+12]);
    for(let j=0;j<poles.length;j++){
      const i=poles[j],s=B[i+12],u=poles[j+1];
      if(s>w.builtS+395)break;
      const k=floor(s/32);
      if(k%3!==2){
        set.at('nightArcade',s,16,.16);
        set.at('contact',s,16,.182,4.45,1,4.45);
      }
      if(u===undefined||B[u+12]-s>33||junction(s+16)<29||k%5===3)continue;
      const x=B[i]+1.15*cos(B[i+3]),z=B[i+2]-1.15*sin(B[i+3]);
      const dx=B[u]+1.15*cos(B[u+3])-x,dz=B[u+2]-1.15*sin(B[u+3])-z;
      set.add('lanternLine',x,.16,z,Math.atan2(dx,dz),Math.hypot(dx,dz)/32,1,1);
    }
    for(let b=b0;b<=b1;b++){
      const s=b*120;
      for(let j=0;j<4;j++){
        const a=4*b+j,r=noise(a+17);
        if(noise(a+3)<.22)continue;
        set.at('bay'+floor(noise(a)*3),s+j*30+7,228+83*noise(7-a),-4,
          .56+.91*r,.32+1.05*noise(a+19)**2+(b%4===0&&j===1?.68:0),1.05,.42*(r-.5));
      }
      set.at('embankment',s+60,215+10*noise(b),-3.5,1,.78+.85*noise(181+b),1);
      if(b%2===1){
        // La navette reste entre deux jetées.
        const anchor=s+34;
        set.living.push({key:'riverBus',s:anchor,d:66+noise(b)*29,k:1.24,phase:b*2.9});
      }
    }
    for(const item of set.casse.liste){
      if(item.parti||item.type!=='kiosque'||item.d!==20)continue;
      set.at('yatai',item.s,18.59,.16);
      set.at('contact',item.s,18.48,.182,7.1,1,3.7);
    }
  }
  if(world==='canyon'){
    // L'axe long des ombres suit le soleil et non le virage de la route.
    const sunYaw=Math.atan2(w.sun[0],w.sun[2]);
    function shade(s,d,y,sx,sz,angle){
      // Projeter l'ellipse sur le plan tangent du sol. Les trois valeurs
      // remplacent la teinte, inutilisée pour les ombres multiplicatives.
      const dx=.5*(w.sol(s+1,d)-w.sol(s-1,d));
      const dz=(w.sol(s,d+.33)-w.sol(s,d-.33))/.66;
      set.at('contact',s,d,y+.05,sx,1,sz,angle,
        [dx*cos(angle)+dz*sin(angle),dz*cos(angle)-dx*sin(angle),0]);
    }
    function patch(name,s,d,k,yaw,shadow){
      const reach=name==='joshua'?0:k>1.7?155:(set.touch?82:119);
      if(reach && Math.abs(s-w.builtS)>reach+68)return;
      const ground=w.sol(s,d);
      set.at(name,s,d,ground,k,k,k,yaw);
      set.list[set.list.length-1].reach=reach;
      if(s>w.builtS+116 || s<w.builtS-116)return;
      const angle=sunYaw-w.toRender(s,d,set.tmp).th;
      shade(s,d,ground,k*2.8,k*1.82,angle);
      if(shadow&&!set.touch){
        const u=s-k*.79*cos(angle),v=d-k*.79*sin(angle);
        shade(u,v,w.sol(u,v),k*4.6,k*1.71,angle);
      }
    }
    for(const item of set.casse.liste){
      if(item.parti||item.type!=='haie'||item.s>w.builtS+352)continue;
      const {s,d}=item;
      if(Math.abs(d)<13||junction(s)<28||MX.gorge(s)>.01||noise(s*2)<.37)continue;
      patch('joshua',s,d,.65+.65*noise(d),noise(s)*2*PI,true);
    }
    for(let b=b0;b<=b1;b++){
      const main=b*120;
      if(main>w.builtS+306)break;
      for(let j=0;j<20;j++){
        const i=b*20+j,t=i*31.817,s=i*6+noise(t)*5.41;
        if(junction(s)<17||MX.gorge(s)>.005)continue;
        const station=b%8===0 && b>=8 && j<11;
        const side=station||j%4===3?-1:1;
        const d=side*(10.15+noise(t+1)*(side>0?6.8:Math.min(7,MX.W(s)-11)));
        const group=floor(noise(t+7)*5);
        const scale=.57+.77*noise(t+2),angle=PI*2*noise(t+9);
        if(s<w.builtS+(set.touch?164:238) && s>w.builtS-154){
          patch(['oats','scree','oats','agaves','pear'][group],s,d,scale,angle,true);
          // Les massifs sont groupés. Les trous entre les groupes évitent
          // une haie continue et conservent des vues sur la plaine.
          if(side>0 && j%3!==1 && !station){
            const bank=10.52+noise(t+31)*2.52;
            patch('scree',s,bank,1.16+noise(t+27)*.86,.21*(angle-PI),true);
            patch('agaves',s+1.4,bank+.42,.76+.53*scale,-angle,true);
            patch('oats',s-1.18,bank-.58,.91*scale,-angle,true);
          }
          const count=set.touch?1:3;
          for(let m=0;m<count;m++){
            const u=s+noise(t+14+m)*4.6-2.3,v=d+side*(1.32*m+noise(t+23+m));
            if(MX.gorge(u)>.005)continue;
            const k=(.47+.71*noise(t+47+m))*scale;
            patch(m===2?'scree':'oats',u,v,k,angle+m,false);
          }
        }
        if(side<0||station||junction(s)<49)continue;
        const outer=19+noise(t+32)*22;
        const size=.93+.87*noise(t+34);
        patch(j%2===0?'scree':'agaves',s,outer,size,angle,false);
        if(j%5===1){
          patch('scree',s,outer+16,size*2.4,-angle,true);
          if(noise(t+27)>.24){
            // Petits pitons dressés devant la deuxième crête.
            const v=outer+34,y=w.sol(s,v),h=4.82+noise(t+41)*10;
            set.at('outcrop',s,v,y+h*.25,10*size,h,8.4*size,angle);
            set.at('outcrop',s-7,v-3,y+.25*h,6.4,.72*h,6.6,-angle);
          }
          patch('joshua',s+2.77,outer+13,.84+.75*noise(t+93),angle,true);
        }
      }
    }
  }

  if(world==='neon'||world==='cote'){
    for(const palm of set.casse.palms){
      const {s,d,y}=palm;
      if(palm.parti||s>w.builtS+242||s<w.builtS-120||junction(s)<18)continue;
      const k=.66+.39*noise(s);
      if(noise(s+3)<.21)continue;
      set.at('palmGarden',s,d,y,k,k+.19,k,.14);
      set.at('contact',s,d,y+.018,4.27*k,1,1.91*k);
    }
  }
  if(world==='cote'){
    for(const item of set.casse.liste){
      if(item.parti||item.s>w.builtS+410)continue;
      const {s,d,b,type}=item;
      const y=w.sol(s,d),j=floor(noise(s)*2);
      if(type==='poste'){
        // La planche horizontale d'origine est remplacée par l'escalier.
        for(const i of b)if(B[i+6]>2.3&&B[i+4]===1)set.hidden[i>>4]=1;
        set.at('rescue',s,d,y);
        set.at('contact',s,d,y+.063,7.4,1,6.5);
      }
      if(type==='catamaran'){
        for(const i of b)if(B[i+7]===9)set.hidden[i>>4]=1;
        set.at('hobie'+j,s,d,y);
        set.at('contact',s,d,y+.056,8.3,1,4.52);
      }
      if(type==='mat' && d>22 && d<25){
        for(const i of b)if(B[i+4]>1)set.hidden[i>>4]=1;
        set.at('pennant'+j,s,d,y+5.53,1.36,1.28,1.1,.17);
        if(noise(s+27)>.29)set.at('lifeline',s,d-.2,y);
      }
    }
    for(let b=b0;b<=b1;b++){
      // Mouillages décalés. Garder le chenal des jetées et le ponton
      // de la grande roue libres, même par forte houle.
      const s=b*120,r=noise(b+129);
      for(let j=0;j<2;j++){
        const u=s+(j?75:18)+25*noise(7*b+9*j);
        if(junction(u)<27||(b%9===6&&j)||b%9===7&&!j||j&&r<.42)continue;
        set.living.push({key:'regatta'+((b+2*j)%3),s:u,d:j?151+31*r:97+21*r,k:(j?.83:.78)+.34*r,phase:2*PI*noise(b*6+j)});
      }
      if(b%9!==6 && b%3!==1)for(let i=0;i<6;i++){
        const u=s+19+i*16;
        if(junction(u)<23)continue;
        set.living.push({key:'seaMarker',s:u,d:83+2.9*sin(u*.061),phase:u*.61,k:1});
      }
      if(s>w.builtS+184)continue;
      const groups=set.touch?6:11;
      for(let j=0;j<groups;j++){
        const seed=b*673+j*27,u=s+noise(seed+37)*120;
        if(junction(u)<14)continue;
        const d=19.88+2*noise(seed+2);
        const k=.62+noise(seed+23)*.72;
        for(let z=0;z<3;z++){
          const x=u+z*.41,v=d+noise(seed+z)*.4;
          set.at('oats',x,v,w.sol(x,v),k,k-.16,k,2.87*z+6.28*noise(seed+1));
          set.list[set.list.length-1].reach=set.touch?81:114;
        }
        set.at('contact',u,d,w.sol(u,d)+.036,4.3*k,1,2.43*k);
      }
    }
  }

  if(world==='port'){
    const hatches=[];
    for(let i=0;i<w.nBoxes*16;i+=16){
      const x=B[i+4],h=B[i+5],style=B[i+7],s=B[i+12],d=B[i+13];
      if(s>w.builtS+482||s<w.builtS-152)continue;
      if(style===6 && x===14 && d===37)hatches.push(s);
      if(style===24 && d===47 && B[i+15]<0){
        // Le jeu décrit le chariot en six boîtes. La peau suit la même
        // glissière et enroule les câbles avant de passer sur le cargo.
        set.hidden[i>>4]=1;
        if(Math.abs(x-12.2)<.01)set.living.push({key:'hoist',x:B[i],z:B[i+2],yaw:B[i+3],
          rate:-B[i+14],phase:B[i+11]*6.2832,range:-B[i+15],tint:[B[i+8],B[i+9],B[i+10]]});
      }
      if(style===6 && h===34 && (d===16||d===34) && s<w.builtS+(set.touch?181:276)){
        set.at('craneFoot',s,d,.02);
        set.at('access',s,d,.02);
        set.at('contact',s,d,.045,5.33,1,4.7);
      }
    }
    for(let b=b0;b<=b1;b++){
      const s=120*b;
      if(b%3!==1)set.at('tanks',s+63,-92,-.5,1,1.04+noise(b+417)*.76,1,noise(3*b));
      if(s>w.builtS+324)continue;
      for(const u of [s+30,s+90]){
        if(junction(u+30)<51)continue;
        const a=w.toRender(u,-15,{}),b=w.toRender(u+60,-15,{});
        set.add('airLine',a.x,0,a.z,Math.atan2(b.x-a.x,b.z-a.z),Math.hypot(b.x-a.x,b.z-a.z)/60,1,1);
      }
      if(b%9<6)for(let j=0;j<6;j++)set.at('deckRail',s+j*20+10,44.86,0);
      if(s>w.builtS+(set.touch?137:234))continue;
      for(let j=0;j<6;j++){
        const u=s+11+j*20,t=b*6+j;
        if(junction(u)<27||noise(t+4)<.23)continue;
        const k=.76+.34*noise(t+10);
        set.at(j%3===0?'spools':'freight',u,-13.78,.022,k,k,k,.194*noise(t+1));
        set.at('contact',u,-13.7,.061,k*6.4,1,k*3.03);
      }
      for(const off of [51,69]){
        const u=s+off;
        // Les tourets sont solidaires de la base industrielle du portique.
        if(junction(u)<44)continue;
        const k=.73+noise(u)*.38;
        set.at('spools',u,17.93,.039,k,k,k,off<60?PI-.24:.26);
        set.at('contact',u,17.93,.063,6.5,1,4.76);
      }
    }
    for(const item of set.casse.liste){
      if(item.parti||item.s>w.builtS+362)continue;
      if(item.type==='borne' && item.d===13){
        set.at('dockGuard',item.s,item.d,.008);
        set.at('contact',item.s,item.d,.056,2.57,1,2.53);
      }
      if(item.type!=='bitte')continue;
      const s=item.s,b=floor(s/120);
      if(b%9<6 && s%120<112 && junction(s)>26){
        set.at('mooring',s,item.d,.02);
        if(noise(s)>.51)continue;
        const pile=hatches.some(u=>Math.abs(u-s)<11);
        if(!pile){
          set.at('spools',s-1.6,37.65,.027,1.13,1.13,1.13,noise(s+91)-.5);
          set.at('contact',s,37.4,.054,7,1,4.9);
        }
      }
    }
  }

}

export function motionLife(set,v,time){
  const {w,library:m}=set;
  for(const a of set.living){

    if(world==='port'){
      const {yaw,range,rate,phase}=a;
      const travel=range*sin(time*rate+phase);
      const x=a.x+cos(yaw)*travel,z=a.z-sin(yaw)*travel;
      if(!visible(v,x,18,z,19))continue;
      const f=Math.min(1,Math.max(0,(travel+25)/20));
      const y=9.63+13.48*f*f*(3-2*f);
      set.put(m.sheaves,x,32.41,z,yaw,1,1,1);
      set.put(m.liftRopes,x,y+1.35,z,yaw,1,31.25-y,1);
      const far=Math.abs(x-v.pos[0])+Math.abs(z-v.pos[2])>(set.touch?37:61);
      set.put(far?m.liftingFar:m.lifting,x,y,z,yaw,1,1,1,a.tint);
      continue;
    }
    const {key,k,x,y,z,th,roll}=a;
    const rad=key==='seaMarker'?.67:key==='riverBus'?14:17;
    if(!visible(v,x,y,z,k*rad))continue;
    set.put(m[key],x,y,z,th,k,k,k,undefined,false,sin(roll/2),0,0,cos(roll/2));
  }
}

// La même pose sert aux maillages et au reflet dans l'eau des deux
// navires les plus proches. Aucun second rendu et aucune lecture GPU.
export function prepareWater(set,cam,time){
  const {w,vessels}=set;
  let first,second,d1=169*169,d2=d1;
  vessels.fill(0);
  if(!w||!set.living)return;
  for(const a of set.living){
    const {key,s,d,phase}=a;
    const mark=key==='seaMarker',bay=key==='riverBus';
    const f=phase+time*(bay?.059:.34);
    const side=bay?d-6*cos(f):mark?d:d+1.76*cos(f);
    const p=w.toRender(s+(mark?0:bay?68:3.55)*sin(f),side,set.tmp);
    a.x=p.x;a.z=p.z;
    a.th=p.th+(bay?Math.atan2(6*sin(f),68*cos(f)):mark?0:.79*sin(phase)+.13*cos(.75*f));
    a.roll=bay?.0235*sin(time*1.5+phase):(mark?.084:.041)*sin(1.32*time+phase);
    a.y=(bay||side>=150?MONDE.oceanY:w.sol(s,side))+(mark?.037:.091)*sin(1.87*time+phase);
    if(mark)continue;
    const dist=(p.x-cam[0])**2+(p.z-cam[2])**2;
    if(dist<d1){second=first;d2=d1;first=a;d1=dist;}
    else if(dist<d2){second=a;d2=dist;}
  }
  for(let i=0;i<8;i+=4){
    const boat=i?second:first;
    if(!boat)break;
    vessels[i]=boat.x;vessels[i+1]=boat.z;
    vessels[i+2]=sin(boat.th)/boat.k;vessels[i+3]=cos(boat.th)/boat.k;
  }
}
