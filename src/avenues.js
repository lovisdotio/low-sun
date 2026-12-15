// Position absolue sur l'axe de la route. Les motifs se répètent à des
// intervalles indépendants des tirages de circulation ou de collision.
import { MONDE } from './monde.js';
import { MX } from './mondes.js';
import { visible } from './visibility.js';

const {PI,floor,abs,cos,sin}=Math;
const id=MONDE.id;
function noise(k){const u=sin(k*19.27+3.8)*7915.721;return u-floor(u)}
const jct=s=>abs(s-Math.max(1,Math.round(s/MONDE.JCT))*MONDE.JCT);
export function avenues(set,w,b0,b1){
  const B=w.boxes;
  if(id==='canyon'){
    for(let b=b0;b<=b1;b++){
      // Une seule arche à chaque traversée du massif. Les carrefours et
      // le pont de la gorge restent dégagés.
      const first=120*b;
      if(b%8===1){
        const s=first+19;
        set.at('windArch',s,0,0,1,1,.99+.16*noise(b),.034);
        for(const [a,d,x,h,z] of [[-11,32,7,18,7],[9,37,9,26,7],[17,33,6,29,5],[-4,46,8,12,9]]){
          set.at('fin'+floor(noise(d)*3),s+a,d,w.sol(s+a,d),x,h,z,noise(a));
        }
      }
      for(let j=0;j<7;j++){
        const k=b*7+j,s=first+j*17+noise(k)*7;
        if(jct(s)<28 || MX.gorge(s)>.01)continue;
        const edge=MX.W(s),h=9.2+noise(k+92)**2*32;
        const d=-edge-1.9+noise(k-7)*3.2;
        set.at('fin'+(k%3),s,d,-1,5.8+noise(k+41)*7,h,3.8+noise(k+117)*4.9,.13*noise(k+2));
        if(s>w.builtS+206 || s<w.builtS-153)continue;
        for(let l=0;l<3;l++){
          const a=s+noise(17*k+l)*6-3,off=d+5.4+noise(19*k-l)*4;
          if(off> -11.7 || MX.gorge(a)>.006)continue;
          const r=1.58+noise(97*k+l)*3.39;
          set.at('fin'+l,a,off,w.sol(a,off)-.51,r,r*(.84+noise(53*k+l)),r*.61,noise(17*k+l));
        }
        for(let l=0;l<3;l++){
          const a=s+noise(96*k+l)*11,off=(l===0?1:-1)*(10.74+noise(32*k+l)*3.68);
          if(MX.gorge(a)>.001)continue;
          set.at('dryGrass',a,off,w.sol(a,off),.78+.56*noise(97*k+l));
          set.list[set.list.length-1].reach=set.touch?56:95;
        }
      }
    }
  }
  if(id==='port'){
    set.radars=[];
    for(let i=0;i<w.nBoxes*16;i+=16){
      const s=B[i+12],d=B[i+13],style=B[i+7],h=B[i+5],x=B[i+4];
      if(s<w.builtS-172||s>w.builtS+592)continue;
      if(style===6&&h===34&&d===16)set.at('piping',s,d,0);
      if(style===6&&d===47&&x===4&&B[i+1]===34)set.at('cargoTruss',s,d,34);
      if(style===0&&x===14&&h===18&&d===58){
        set.at('bridgeDeck',s,d,0);
        const p=w.toRender(s,d,{});
        set.radars.push({x:p.x+4*sin(p.th),z:p.z+4*cos(p.th),th:p.th});
      }
    }
    // La tuyauterie est fixée au terminal, en retrait du grillage.
    for(let s=20*Math.ceil((w.builtS-182)/20)+10;s<w.builtS+302;s+=20)
      if(jct(s)>22)set.at('conduit',s,-15.33,0);
  }
  if(id==='cote'){
    for(let b=b0;b<=b1;b++){
      const s=120*b;
      if(b%9===6)set.at('vistaPier',s+88,80,-1.6,1.47,1.47,1.47,PI-1.24);
    }
    for(let i=0;i<w.nBoxes*16;i+=16){
      const s=B[i+12],d=B[i+13];
      if(abs(s-w.builtS)>232 || B[i+7]!==6)continue;
      if(abs(d-19.42)<.01&&abs(B[i+4]-11.7)<.02){
        set.at('rim',s,d,0);
        if(noise(s)>.28){
          const a=s+1.98*noise(s+8),v=20.96;
          const k=.72+noise(s+9)*.47;
          set.at('fanPalm',a,v,w.sol(a,v),k,k,k,6.28*noise(s+3));
          set.at('contact',a,v,w.sol(a,v)+.048,3.61,1,3.39);
        }
      }
    }
    for(const item of set.casse.liste){
      const {s,d}=item;
      if(item.parti||abs(s-w.builtS)>173)continue;
      if(item.type==='bar')set.at('tiki',s,d,w.sol(s,d));
      if(item.type!=='parasol'||!item.b.length||noise(s+1)<.18)continue;
      const a=s+.114*noise(s),v=d-.73;
      set.at('picnic'+floor(noise(s+2)*3),a,v,w.sol(a,v),1,1,1,.15-.31*noise(s+4));
      set.list[set.list.length-1].reach=set.touch?39:72;
      set.at('contact',a,v,w.sol(a,v)+.031,1.8,1,1.72);
    }
  }
  if(id==='neon'){
    for(let b=b0;b<=b1;b++){
      const s=120*b;
      if(b%4===0 || b%4===3){
        const anchor=s+(b%4===0?56:62);
        set.at('suspension',anchor,0,0);
        set.at('ray',anchor,0,7.71,1,1,1,b%4===0?.12:-.095);
        for(const u of [-19,17,30])set.at('span',anchor+u,0,0);
      }else if(b%4===1)for(const u of [30,61,84])set.at('span',s+u,0,.29);
    }
    for(let i=0;i<w.nBoxes*16;i+=16){
      const s=B[i+12],d=B[i+13],style=B[i+7],h=B[i+5],x=B[i+4],z=B[i+6];
      if(abs(s-w.builtS)>329)continue;
      if(style===6&&d===20&&h===1.5)set.at('viaduct',s,d,0);
      if(style===6&&abs(h-9.9)<.01){
        if(d===24||(d===16&&floor(s/32)%3===2))set.at('column',s,d,.16);
        if(d===24&&s<w.builtS+184&&s>w.builtS-115){
          set.at('vend',s,d-.72,.16);
          set.at('contact',s,d-.71,.183,2.74,1,1.12);
        }
      }
      if(style<=1&&d+z/2< -13.9&&d+z/2> -14.5&&h>9.6&&x>13&&B[i+1]===0){
        const k=floor(noise(s)*3),off=-x*.34,yaw=B[i+3];
        const distance=z*.5+1.29;
        set.add('cinema'+k,B[i]+sin(yaw)*off+cos(yaw)*distance,Math.min(h-1.4,8.49+noise(s+11)*2.34),
          B[i+2]+cos(yaw)*off-sin(yaw)*distance,yaw,1,1,1);
      }
    }
  }
}
export function moveAvenues(set,v,time){
  if(id==='port')for(const a of set.radars){
    if(visible(v,a.x,29,a.z,4))set.put(set.library.radar,a.x,28.12,a.z,a.th+time*1.29,1,1,1);
  }
}
