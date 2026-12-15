// Petits ensembles construits une fois pour le monde en cours. Repère
// local x = sens de circulation, y = hauteur, z = droite de la chaussée.
import {landmarks} from './landmarks.js';
const {PI,cos,sin}=Math, tau=PI*2, sides=[-1,1];
const slate=0x273244, cream=0xffefd3, brass=0xfbb338, wood=0xb36e3c;
function noise(i){const a=sin(i*19.17+4.2)*1831.57;return a-Math.floor(a)}

export function habitat(world,model){
  const {begin,quad,panel,oval,tube,ring}=model;
  function line(a,b,r,c,e=0){tube([a,b],r,c,e,4)}
  function box(x,y,z,w,h,d,c,e=0){
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,m=z-d/2,n=z+d/2;
    quad([a,l,m],[b,l,m],[b,t,m],[a,t,m],c,e);
    quad([a,l,n],[b,l,n],[b,t,n],[a,t,n],c,e);
    quad([a,l,m],[a,l,n],[a,t,n],[a,t,m],c,e);
    quad([b,l,m],[b,l,n],[b,t,n],[b,t,m],c,e);
    quad([a,t,m],[a,t,n],[b,t,n],[b,t,m],c,e);
    quad([a,l,m],[a,l,n],[b,l,n],[b,l,m],c,e);
  }
  function flag(x,y,z,width,height,c,cut){
    // Les coordonnées locales (x=0 à la hampe) donnent la prise au vent.
    const pt=(k,m)=>[x+width*k/7,y-height*m-.14*k/7,z+.10*sin(k*.87)];
    for(let i=0;i<7;i++){
      const h=k=>cut?.16+.84*(1-k/7):1;
      quad(pt(i,0),pt(i+1,0),pt(i+1,h(i+1)),pt(i,h(i)),i===1?cream:c,244);
    }
  }
  // Rosettes irrégulières, nervure en relief et ombre à la naissance.
  function fan(x,y,z,r,n,colors,rise=0){
    for(let i=0;i<n;i++){
      const a=i*2.399+x+z,k=.49+.62*noise(i+x*11),h=r*k;
      const u=cos(a),v=sin(a),out=h*(.29+.73*noise(57-i));
      const top=[x+u*out,y+h*(rise+.95-.74*i/n),z+v*out];
      const mid=[x+u*out*.42,y+h*(rise+.95-.74*i/n)*.78,z+v*out*.42];
      const off=h*(.06+.085*noise(i-3));
      quad([x,y,z],[mid[0]-v*off,mid[1],mid[2]+u*off],top,
        [mid[0]+v*off,mid[1]-.055*h,mid[2]-u*off],colors[i%colors.length],253);
    }
  }
  landmarks(world,{...model,box,line,fan});
  if(world==='neon'||world==='cote'){
    const night=world==='neon';
    begin('cascade');
    box(0,.09,0,1.94,.18,.42,night?0x425168:0xe29a6a);
    for(let i=0;i<6;i++){
      const x=-.81+i*.325;
      fan(x,.19,.12,.56,12,[0x295537,0x529956,0x98b447,0x407342],.05);
      const drop=2+Math.floor(6*noise(i+9));
      for(let j=0;j<drop;j++){
        const u=x+.1*sin(j*4+i),y=.29-j*.119,z=.31+.07*cos(i+j);
        const r=.175*(1-j/drop*.68);
        quad([u-r,y,z],[u,y+r,z+.05],[u+r,y,z],[u,y-r,z+.05],
          [0x295738,0x53772e,0x758834][j%3],253);
        if((j+i)%3===0)oval(u,y,z+.095,r*.8,r*.69,r*.69,
          night?0xce3d84:[0xe23159,0xf77375,0xff5064][i%3],night?16:0,4);
      }
    }
    begin('cascadeFar');
    box(0,.14,.11,1.94,.29,.45,0x48602e);
    for(let j=-2;j<=2;j++)oval(j*.37,.236+.112*sin(j),.26,.24,.194,.19,j%2?0xdd494f:0x668243,night?13:0,4);
    if(night){
      begin('lanternFar');
      oval(0,0,0,.497,.504,.479,0xff5728,130,6);
      const mint=0x42e3db,red=0xff4827,rose=0xf1255c;
      for(const far of [false,true]){
        begin(far?'nightArcadeFar':'nightArcade');
        // Habillage des piliers du viaduc. Les montants restent dans
        // l'empreinte existante. La lanterne et l'enseigne sont suspendues.
        box(0,4.6,0,1.29,8.16,1.29,0x362442,5);
        for(const h of [.54,3.42,7.65]){
          box(0,h,0,1.42,.22,1.42,0x2f2b42);
          box(0,h+.12,0,1.43,.047,1.43,h>4?mint:red,97);
        }
        for(const sign of sides){
          const d=.656*sign;
          box(d,5.46,-.03,.06,3.92,1.17,0x211031,4);
          for(const z of [-.53,.46])line([d*1.065,3.58,z],[d*1.065,7.28,z],.032,red,95);
          // Trois fleurs découpées dans le bandeau rouge.
          if(!far)for(let k=0;k<3;k++)for(let j=0;j<5;j++){
            const a=tau*j/5,h=4.32+k*1.13;
            const p=t=>[d*1.08,h+.212*sin(t),.212*cos(t)];
            quad([d*1.08,h,0],p(a-.52),[d*1.08,h+.40*sin(a),.40*cos(a)],p(a+.52),cream,65);
          }
          if(!far)for(let j=0;j<7;j++)box(d,1.98,j*.153-.47,.084,2.61,.054,wood,6);
        }
        box(0,7.34,-1.59,.15,.14,2.1,slate);
        box(0,4.76,-1.59,.14,.13,2.07,slate);
        box(0,6.06,-1.69,.83,2.37,1.35,0x461c24,5);
        for(const dx of sides){
          const x=dx*.44;
          // Noren, bol laqué et nouilles, visibles de profil en conduite.
          for(const z of [-2.31,-1.07])box(x,6.07,z,.04,2.29,.047,mint,125);
          for(const h of [4.95,7.19])box(x,h,-1.69,.04,.05,1.25,mint,125);
          const arc=[];
          for(let j=0;j<9;j++)arc.push([x,5.98-.51*sin(PI*j/8),-1.69+.48*cos(PI*j/8)]);
          tube(arc,.048,red,170,4);
          line([x,5.98,-2.17],[x,5.98,-1.21],.043,cream,100);
          for(const z of [-1.96,-1.68,-1.4])
            tube([[x,6.17,z],[x,6.42,z-.084],[x,6.65,z+.08],[x,6.94,z-.06]],.037,brass,134,4);
        }
      }
      for(const far of [false,true]){
        begin(far?'lanternLineFar':'lanternLine');
        const wire=[];
        for(let i=0;i<=24;i++){
          const x=32*i/24,h=7.57-1.92*sin(PI*i/24);
          wire.push([x,h,0]);
          if(i%2===0)continue;
          const large=i%4===1,r=large?.315:.157;
          const y=h-.18-1.19*r;
          line([x,h,0],[x,y+r,0],.018,slate);
          oval(x,y,0,r,r*1.36,r,large?0xff4725:0xffbb63,large?88:151,far?4:8);
          if(far)continue;
          for(const side of sides)box(x,y+side*1.26*r,0,r,.071,r,0x3d2031);
          if(large){
            line([x,y-.44,0],[x,y-.74,0],.034,red,39);
            for(const k of [-1,0,1])
              {
                const r=k?.28:.317;
                // Les nervures sont des bandes de papier de 2 cm.
                for(let j=0;j<8;j++){
                  const p=(i,h)=>[x+r*cos(tau*i/8),y+k*.17+h,r*sin(tau*i/8)];
                  quad(p(j,-.014),p(j+1,-.014),p(j+1,.014),p(j,.014),0x8b2931,11);
                }
              }
          }
        }
        tube(wire,.023,0x211828,0,4);
      }
      begin('yatai');
      // Le comptoir épouse exactement le kiosque physique du front de mer.
      box(0,1.34,0,3.93,1.51,.11,0x531f22,8);
      box(0,1.43,-.081,3.61,.86,.06,0xefa560,35);
      box(0,.87,-.21,4.02,.119,.62,wood,22);
      box(0,.796,-.465,3.95,.039,.04,brass,96);
      for(let j=-8;j<=8;j++){
        box(j*.226,.41,-.064,.13,.68,.097,0xa43620,9);
        box(j*.226,1.43,-.136,.029,.87,.05,0x452038);
      }
      for(let i=0;i<8;i++){
        const x=(i-3.5)*.524;
        quad([x-.26,2.54,.17],[x+.26,2.54,.17],[x+.26,2.08,-.72],[x-.26,2.08,-.72],i%2?0xb91d38:0xcb3242,16);
        const h=1.71+.072*cos(i);
        quad([x-.246,2.08,-.72],[x+.246,2.08,-.72],[x+.239,h,-.739],[x-.239,h,-.739],0x992737,15);
        box(x,h+.065,-.752,.46,.025,.02,cream,47);
        const col=[0x346145,0xb74326,0xffbd42,0x4b2821][i%4];
        tube([[x,.93,-.26,.068],[x,1.12,-.26,.066],[x,1.16,-.26,.029],[x,1.24,-.26,.028]],.05,col,16,6);
        box(x,1.04,-.325,.093,.057,.01,cream,29);
      }
      // Retourner le comptoir sur les deux murs borgnes du kiosque.
      for(const side of sides){
        const x=2.041*side;
        box(x,1.35,1.41,.124,2.51,2.68,0x562e27,6);
        box(x*1.04,1.5,1.4,.084,1.18,2.33,0xffb057,34);
        box(x*1.08,.89,1.43,.39,.115,2.54,wood,15);
        box(x*1.04,2.56,1.31,.65,.173,2.9,slate);
        for(let j=0;j<8;j++){
          const z=.254+j*.326;
          box(x*1.073,1.43,z,.05,1.32,.054,0x3b1825);
          box(x*1.059,.445,z,.088,.72,.21,0xb74b2b,7);
          box(x*1.19,2.36,z,.032,.36,.32,j%2?0xf44c3f:0xd2372a,26);
        }
        box(x*1.16,2.14,1.39,.134,.12,2.74,0x852039,8);
        for(const z of [.36,2.34]){
          line([x*1.21,2.46,z],[x*1.21,1.86,z],.025,slate);
          oval(x*1.21,1.78,z,.187,.304,.184,0xff6324,97,8);
          box(x*1.21,1.51,z,.19,.055,.17,slate);
        }
      }
      // Façades de la rive opposée, fenêtres procédurales en fragment.
      for(let j=0;j<3;j++){
        begin('bay'+j);
        const light=[mint,0xff8f48,rose][j];
        let base=0;
        for(let k=0;k<=j;k++){
          const w=21-k*4.2,d=17-3*k,h=k===0?39:10-k;
          box(0,base+h/2,0,w,h,d,0x213565,243);
          box(0,base+h-.53,0,w+.26,.23,d+.26,light,j===1?24:64);
          if(j!==1)for(const u of sides)box((w/2-.38)*u,base+h*.5,-d/2-.1,.21,h-.77,.2,light,23);
          base+=h;
        }
        box(0,base+1,0,9,2,9,slate);
        if(j){
          line([0,base,0],[0,base+11,0],.24,slate);
          oval(0,base+11,0,.41,.39,.41,red,211,6);
        }
      }
      begin('embankment');
      box(0,1,0,137,3.5,21,0x161c2f);
      for(let j=0;j<10;j++){
        const x=j*12-55,h=3+8*noise(j);
        box(x,2+h*.5,0,12,h,18,0x1a1529,243);
        box(x,h+1.83,-9.1,11.8,.21,.2,j%3===2?mint:brass,47);
        line([x,2,-10.2],[x,5.7,-10.2],.077,slate);
        box(x,5.7,-10.2,.48,.38,.37,cream,121);
      }
      begin('riverBus');
      for(const side of sides){
        const hull=[[12,0],[8,2.64],[-10,2.64],[-11,0]];
        for(let i=1;i<hull.length;i++){
          const [x,z]=hull[i-1],[u,v]=hull[i];
          quad([x,1.37,z*side],[u,1.37,v*side],[u*.94,-.81,v*.87*side],[x*.94,-.81,z*.87*side],0xd2b6a1,7);
          line([x,1.38,z*side],[u,1.38,v*side],.09,mint,85);
        }
        for(let k=0;k<2;k++){
          const y=1.44+k*1.95;
          for(let i=0;i<11-k*3;i++)box(6.4-1.53*i,y+.93,2.186*side,1.23,.89,.044,
            i%5?0xffbf79:0x843f24,62);
        }
      }
      box(-1,2.32,0,17.3,1.94,4.32,0x393548,9);
      box(-1,3.41,0,17.89,.19,4.75,cream,24);
      box(.97,4.28,0,12.77,1.79,4.32,0x213042,9);
      box(.98,5.22,0,13.26,.22,4.68,cream,51);
      for(const k of sides){
        for(let i=-6;i<=6;i++){
          line([i*1.43,3.49,k*2.35],[i*1.43,4.13,k*2.35],.041,cream);
          if(i%2)oval(i*1.43,.694,k*2.62,.276,.479,.17,0x211823,2,6);
        }
        for(const h of [3.8,4.13])line([-9.47,h,k*2.35],[8.14,h,k*2.35],.031,cream);
        box(7.39,4.36,k*.97,.081,.86,1.84,0x5bcbd4,24);
        line([2.53,5.29,k*1.18],[0,7.37,0],.028,cream);
      }
      box(-3.67,5.66,0,2.51,.72,1.38,0x524656);
      box(-3.67,6.05,0,2.61,.113,1.43,red,51);
      line([0,5,0],[0,7.37,0],.092,cream);
      oval(0,7.43,0,.21,.21,.21,red,172,6);
    }
  }
  if(world==='canyon'||world==='cote'){
    const shore=world==='cote';
    const palette=shore?[0x546429,0x8a913a,0xb2ad57,0xbaaa64]:[0x92704a,0x68412c,0xc7995e,0x867449];
    for(const far of [false,true]){
      begin(far?'oatsFar':'oats');
      // Touffes irrégulières, arêtes courbes et épis sur les tiges longues.
      for(let i=0;i<(far?17:48);i++){
        const a=2.399963*i,u=cos(a),v=sin(a),w=far?.086:.034;
        const h=.22+.66*noise(i+17),d=.15+.49*noise(i*2);
        const origin=[u*.13,-.14,v*.13],x=u*d+.17*h,z=v*d;
        const color=palette[i%4];
        if(far){
          quad([origin[0]-w,-.18,origin[2]+v*w],[origin[0]+w,-.18,origin[2]-v*w],[x,h,z],null,color);
        }else{
          const l=[x*.49-w*v,h*.65,z*.49+w*u],r=[x*.49+w*v,h*.65,z*.49-w*u];
          quad([origin[0]-w*v,-.14,origin[2]+w*u],[origin[0]+w*v,-.14,origin[2]-w*u],r,l,palette[(i+1)%4],253);
          quad(l,r,[x,h,z],null,color,253);
          if(h>.71)quad([x,h-.083,z],[x+.047,h,z+.029],[x+.148,h+.149,z+.02],[x+.006,h+.025,z-.022],0xebc381,253);
        }
      }
    }
  }
  if(world==='canyon'){
    // Pitons de second plan. Les variations de rayon gardent des
    // cassures lisibles sans des milliers de triangles cachés par la dune.
    begin('outcrop');
    const radii=[.54,.53,.422,.404,.353,.294];
    const levels=[-.56,-.14,.06,.29,.36,.46];
    function rock(i,j){
      const a=tau*i/14;
      const r=radii[j]*(1+.19*sin(a*4)+.11*cos(a*3)+.04*cos(a*11+j));
      return [cos(a)*r+.018*j,levels[j]+.031*cos(a*2)+.027*sin(a*3+j),sin(a)*r];
    }
    for(let i=0;i<14;i++){
      for(let j=0;j<5;j++)quad(rock(i,j),rock(i+1,j),rock(i+1,j+1),rock(i,j+1),
        [0x8a4b39,0xa25434,0x994e31,0xce8659,0xab633c][j],252);
      quad(rock(i,5),rock(i+1,5),[0,.475,0],null,0xd49364,252);
    }
    const olive=[0x637036,0x54532a,0x979644,0x56582d,0x806537];
    for(const far of [false,true]){
      const suffix=far?'Far':'';
      begin('joshua'+suffix);
      // Fourches asymétriques, jupes de feuilles sèches et bouquets
      // terminaux. Le niveau lointain conserve la même silhouette.
      tube([[0,-.21,0,.294],[.08,1.15,.06,.205],[0,1.62,0,.22],[.25,2.45,-.09,.18],
        [.22,3.33,-.12,.115],[-.11,3.85,-.18,.13]],.2,0x644129,0,far?5:8);
      const ends=[[-.11,3.94,-.18,.87]];
      for(const [x,y,z,l,t] of [[1.32,2.91,-.22,1.48,.91],[-.73,2.87,.11,1.08,.77],
        [-1.39,2.13,.26,1.71,.56],[.17,3.06,1.24,2.11,.72],[.86,3.82,-.81,2.72,.61]]){
        tube([[.11,l,0,.137],[x*.57,l+.29,z*.53,.16],[x*.94,y-.44,z*.92,.109],[x,y,z,.135]],.13,0x734e35,0,far?4:6);
        ends.push([x,y,z,t]);
      }
      for(const [x,y,z,r] of ends){
        oval(x,y-.09,z,r*.42,r*.54,r*.4,0x79603b,0,far?4:6);
        fan(x,y,z,r,far?14:39,olive,.07);
        if(!far)for(let i=0;i<16;i++){
          const a=tau*i/16;
          const p=k=>[x+cos(k)*.32*r,y+.07,z+sin(k)*.32*r];
          quad(p(a-.3),p(a+.3),[x+.42*r*cos(a),y-r*(.42+.53*noise(i)),z+.42*r*sin(a)],null,0x90603a);
        }
      }
      begin('pear'+suffix);
      for(let j=0;j<6;j++){
        const a=j*2.39,u=cos(a),v=sin(a);
        for(let i=0;i<(j%2?2:3);i++){
          const x=u*(.26*i+.19),z=v*(.24*i+.16),y=.18+i*.28+.11*sin(a);
          oval(x,y,z,.188,.263,.127,[0x4a542a,0x65743c,0x859142][i],253,far?4:6);
          if(!far && i>=1){
            oval(x-.055,y+.226,z+.031,.065,.084,.057,0xe3472a,0,4);
            oval(x+.049,y+.22,z-.034,.054,.079,.061,0xe87b24,0,4);
          }
        }
      }
      begin('agaves'+suffix);
      fan(0,-.09,0,1.24,far?17:38,[0x344b37,0x526341,0x6e7650,0x86985c,0x5c785e],.04);
      fan(.57,-.06,.39,.68,far?6:17,olive);
      if(!far){
        for(let j=0;j<9;j++){
          const x=cos(2.4*j)*.78,z=sin(2.4*j)*.61,h=.27+.32*noise(j+14);
          line([x,-.12,z],[x+.13,h,z+.1],.012,0x686336);
          oval(x+.13,h,z+.1,.079,.063,.073,j%3?0xffb922:0xf5791a,0,4);
        }
      }
      begin('scree'+suffix);
      for(let k=0;k<(far?3:9);k++){
        const a=k*2.3999,dx=.231*k*cos(a),dz=.157*k*sin(a);
        const r=(.64-.058*k)*(.71+.49*noise(k+2)),h=r*(.54+.55*noise(k));
        const n=far?4:6;
        function tip(j,layer){
          const t=j*tau/n+a;
          const l=r*(1-layer*.36)*(1+.17*sin(t*4));
          return [dx+cos(t)*l*1.28+layer*.14,-.17+h*layer*(1+.14*sin(t*2)),dz+sin(t)*l];
        }
        for(let i=0;i<n;i++){
          quad(tip(i,0),tip(i+1,0),tip(i+1,1),tip(i,1),0x9e5838,252);
          quad(tip(i,1),tip(i+1,1),[dx+.14,h-.11,dz],null,0xc48057,252);
        }
      }
    }
  }

  if(world==='cote'||world==='neon'){
    // Les plantes et les fleurs restent sur les fosses des palmiers.
    const night=world==='neon';
    for(const far of [false,true]){
      begin(far?'palmGardenFar':'palmGarden');
      const colors=night?[0x265750,0x2d8370,0x159686,0x56bf83]:[0x244126,0x51732f,0x8d9e35,0x458340];
      for(let i=0;i<7;i++){
        const x=.89*cos(i*2.4),z=.37*sin(i*2.4);
        fan(x,-.042,z,.59+.45*noise(i),far?5:17,colors);
        if(!far)for(let j=0;j<3;j++){
          const u=x+.18*sin(j*2.4),v=z+.18*cos(j*2.4),y=.33+.31*noise(7*i+j);
          line([x,.014,z],[u,y,v],.011,0x577232);
          const c=night?(j?0xe34b84:0xff8970):(j?0xf54725:0xffab18);
          for(let k=0;k<4;k++){
            const a=k*1.57;
            quad([u,y-.08,v],[u-.05,y,v+.056],[u+.102*cos(a),y+.082,v+.116*sin(a)],
              [u+.056,y,v-.052],c,night?17:2);
          }
        }
      }
    }
  }
  if(world==='cote'){
    const aqua=0x2ca1a6,navy=0x162c49,vermilion=0xf3362c;
    // Les pans sont cousus le long de la chute. La section transversale
    // prend du creux au milieu, sans déformer le mât ni les haubans.
    function sail(x,y,height,foot,lean,accent,small){
      const rows=10;
      function point(i,j){
        const u=i/5,v=j/rows,h=(1-v);
        return [x+lean*v+foot*h*u,y+v*height-.038*h*sin(PI*u),
          (.16+.143*h)*sin(PI*u)*h*Math.abs(foot)+u*h*foot*.059];
      }
      for(let j=0;j<rows;j++){
        const c=small?j===5||j===3?cream:j<3?brass:accent:j===2||j===7||j===8?accent:j===3?navy:cream;
        const e=small||c===cream?8:3;
        for(let i=0;i<5;i++)
          quad(point(i,j),point(i+1,j),point(i+1,j+1),j===rows-1?null:point(i,j+1),c,e);
        if(!small && j%2===1 && j<9)line(point(4,j),point(5,j),.016,0xbea685);
      }
    }
    for(let v=0;v<3;v++){
      const accent=[vermilion,aqua,0xe89922][v];
      begin('regatta'+v);
      const points=[[-5.54,.87,-.18],[-4.66,1.51,.04],[-2.2,1.86,.04],[.4,1.92,.08],[3.1,1.51,.19],[4.9,.71,.31],[6.38,0,.6]];
      const top=(j,k,t)=>{
        const [x,z,y]=points[j];
        return [x*(.85+.15*t),t*1.97-.83+y,k*z*(.64+.39*t)];
      };
      for(const k of sides){
        for(let j=1;j<points.length;j++){
          let lo=0;
          for(const h of [.51,.61,.89,.945,1]){
            quad(top(j-1,k,lo),top(j,k,lo),top(j,k,h),top(j-1,k,h),
              h===.61?accent:h===.945?navy:h===.51?0x2a3543:cream);
            lo=h;
          }
          quad(top(j-1,k,1),top(j,k,1),top(j,-k,1),top(j-1,-k,1),0xbd976c);
          const A=top(j-1,k,1),D=top(j,k,1);
          const up=a=>[a[0],a[1]+.55,a[2]];
          line(A,up(A),.023,cream);
          line(up(A),up(D),.016,0xa19074);
        }
        line([.35,14.28,0],[-.45,1.18,k*1.75],.026,0x52493e);
        for(let j=-2;j<=2;j++)oval(j*.794-.52,1.54,1.18*k,.267,.109,.06,navy,0,6);
      }
      quad(top(0,-1,0),top(0,1,0),top(0,1,1),top(0,-1,1),cream);
      box(-.61,1.405,0,4.93,.58,2.33,cream);
      box(-.6,1.739,0,5.11,.149,2.49,0xfaf5e8);
      line([.36,1.18,0],[.36,15.83,0],.073,cream);
      line([.36,2.46,0],[-5.43,2.45,-.34],.063,navy);
      for(const k of sides)line([k*5.46,1.36,0],[.36,15.31,0],.018,slate);
      line([.36,9.44,-1.1],[.36,9.44,1.1],.039,slate);
      sail(.284,2.54,12.84,-5.41,0,accent,false);
      if(v!==2)sail(5.29,2.21,11.72,-4.63,-4.36,accent,false);
      else line([5.31,1.65,0],[.41,13.93,0],.055,cream);
      flag(.36,15.63,0,-1.53,.51,accent,true);
      if(v===2)continue;
      begin('hobie'+v);
      sail(.53,1.26,6.72,-3.03,0,accent,true);
      line([.56,1.23,0],[-2.56,1.23,-.19],.05,navy);
      for(const d of sides){
        line([-1.8,.44,d],[.61,7.96,0],.022,navy);
        box(0,.28,d,5.43,.102,.436,accent);
      }
      begin('pennant'+v);
      flag(0,0,0,-2.04,.79,accent,false);
    }
    begin('rescue');
    for(const k of sides){
      // Lames horizontales, fenêtres en bandeau et jambes croisées.
      line([-1.11,0,k*1.1],[1.11,1.72,k*1.1],.068,wood);
      line([1.11,0,k*1.1],[-1.11,1.72,k*1.1],.068,wood);
      for(let i=0;i<6;i++){
        box(k*1.26,1.93+i*.127,0,.044,.034,2.51,aqua);
        box(0,1.93+i*.127,k*1.26,2.52,.034,.044,aqua);
      }
      for(const a of [-1,0,1]){
        box(a*.78,3.11,k*1.28,.739,.951,.08,navy);
        box(k*1.28,3.11,a*.78,.08,.951,.739,navy);
        box(a*.78,3.21,k*1.331,.688,.537,.02,0x408791);
        box(k*1.331,3.21,a*.78,.02,.537,.688,0x408791);
      }
      box(k*1.63,2.51,0,.064,.071,3.31,cream);
      for(const z of [-1.599,-.61,.61,1.599])
        box(k*1.63,2.17,z,.06,.719,.066,cream);
      line([k*.54,.74,-3.84],[k*.54,2.61,-1.58],.047,cream);
      line([k*.54,.01,-3.84],[k*.54,1.81,-1.58],.079,wood);
      for(const z of [-3.83,-2.71,-1.61])
        box(k*.54,.46+(z+3.83)*.811,z,.072,.93,.072,cream);
    }
    for(let i=0;i<9;i++)box(0,.12+i*.199,-3.83+i*.258,1.13,.072,.28,0xd9a56d);
    box(0,3.99,0,3.67,.13,3.72,aqua);
    box(0,4.14,0,3.25,.19,3.31,cream);
    box(0,4.22,0,2.86,.13,2.91,vermilion);
    ring(.97,2.4,-1.61,.431,.431,.117,vermilion,0,false,18);
    for(const k of sides){
      box(.97+k*.431,2.4,-1.61,.231,.149,.245,cream);
      box(.97,2.4+k*.431,-1.61,.149,.231,.245,cream);
    }
    line([0,4.08,0],[0,6.56,0],.049,slate);
    flag(0,6.55,0,-1.95,.873,vermilion,false);
    begin('seaMarker');
    tube([[0,-.31,0,.27],[0,.11,0,.259],[0,.36,0,.138],[0,.41,0,.021]],.2,vermilion,0,8);
    tube([[0,.12,0,.264],[0,.23,0,.207]],.2,cream,0,8);
    begin('lifeline');
    for(let i=0;i<7;i++){
      const a=i*2.27,x=cos(a)*.55,z=sin(a)*.61;
      fan(x,-.04,z,.8,10,[0x435325,0x598734,0xa3ab57]);
    }
    ring(0,1.32,0,.433,.433,.126,vermilion);
    for(const j of sides){
      box(.433*j,1.32,0,.25,.154,.246,cream);
      box(0,1.32+.433*j,0,.154,.25,.246,cream);
    }
    box(0,1.32,.086,.994,.065,.091,wood);
  }

  if(world==='port'){
    const black=0x201f22,steel=0x555863,yellow=0xffb72a,rust=0xa05833,white=0xdfd6bf;
    // Guindeaux. Flasques percées, axe creux, couches de câble goudronné.
    function drum(x,y,z,r,small){
      const n=small?9:16;
      tube([[x,y,z-.62*r,.72*r],[x,y,z+.62*r,.72*r]],r,0x393744,0,n);
      if(!small)for(let j=-4;j<=4;j++)ring(x,y,z+j*.135*r,.71*r,.71*r,.066*r,0x262931,0,false,14);
      for(const k of sides){
        const a=z+k*r*.58,b=z+k*r*.727;
        tube([[x,y,a-k*.003,.21*r],[x,y,a,r],[x,y,b,r],[x,y,b+k*.003,.21*r]],r,0xbc824e,0,n);
        tube([[x,y,a,.18*r],[x,y,b+k*.023,.19*r]],r,black,0,n);
        if(!small){
          ring(x,y,b,.31*r,.31*r,.05*r,slate,0,false,12);
          for(let i=0;i<8;i++){
            const u=x+.433*r*cos(i*PI*.25),v=y+.433*r*sin(i*PI*.25);
            box(u,v,b,.064,.066,.12,steel);
          }
          for(let i=-2;i<=2;i++){
            const u=x+i*.337*r;
            const h=r*.954*Math.sqrt(1-(i*.337)**2);
            if(i===0)continue;
            line([u,y-h,b+k*.003],[u,y+h,b+k*.003],.011,0x7f4f30);
          }
        }
      }
      for(const d of sides)box(x+d*r*.56,y-r+.094,z,.23,.189,1.36*r,wood);
    }
    for(const far of [false,true]){
      const suffix=far?'Far':'';
      begin('spools'+suffix);
      drum(0,1.15,0,1.15,far);
      drum(1.94,.734,.23,.734,far);
      if(!far)tube([[-.14,.14,.11],[-1.13,.077,-.73],[-1.46,.06,-1.12],[-.82,.059,-1.93],[1.61,.063,-1.54],[2.14,.05,-1.79]],.049,black);
      begin('freight'+suffix);
      // Lots sanglés sur palettes. Les pieds creux laissent une prise.
      for(const [x,z,y,w,h,c] of [[-1.27,0,0,2.1,1.59,0xa36d40],[.82,0,0,1.89,1.33,0xbe9359],
        [-1.16,0,1.81,1.89,1.08,0xc09666],[2.5,.27,0,1.22,.88,0x568181]]){
        if(far){
          box(x,y+.12+h/2,z,w*.95,h+.24,1.66,c);
          for(const k of sides)panel(x+.065,y+h*.68,z+k*.848,.39,.235,0,white);
          continue;
        }
        for(const u of [-.42,0,.42])box(x+u*w,y+.089,z,.17,.18,1.81,wood);
        box(x,y+.19,z,w,.13,1.79,0x86552c);
        box(x,y+.238+h/2,z,w*.95,h,1.66,c);
        for(const k of sides){
          box(x+k*w*.317,y+.24+h/2,z,.053,h+.035,1.69,0x254343);
          if(far)continue;
          box(x,y+.34,z+k*.83,w*.94,.11,.087,0xe1b277);
          box(x,y+h+.17,z+k*.83,w*.94,.11,.087,0xe1b277);
          for(let j=-2;j<=2;j++)box(x+w*j*.193,y+.23+h/2,z+k*.847,.017,h-.105,.012,0x70412d);
          box(x+.065,y+h*.68,z+k*.86,.39,.235,.027,white);
          for(let j=0;j<4;j++)box(x+.01,y+h*.68+.072-j*.044,z+k*.876,.21+.072*noise(j),.021,.009,slate);
        }
      }
      begin('craneFoot'+suffix);
      box(0,.47,0,1.89,.94,2.16,black);
      box(0,.27,0,1.961,.057,2.21,yellow);
      if(!far)for(const k of sides){
        line([k*.79,.93,-.81],[k*.79,2.89,-.81],.053,yellow);
        box(k*.823,1.86,-.61,.13,.284,.481,steel);
        // Bouteilles hydrauliques et caillebotis.
        tube([[k*.89,.71,.43],[k*.89,2.82,.43]],.154,0xb76a32,0,7);
        line([k*.89,2.82,.43],[k*.89,5.1,.43],.066,steel);
        box(k*.89,4.95,.43,.44,.245,.39,slate);
        for(const h of [3.15,6.34,9.53]){
          box(0,h,0,1.58,.163,1.58,steel);
          box(k*.824,h+.05,-.59,.09,.158,.22,0xff9a35,60);
        }
      }
      if(!far)for(let j=-4;j<=4;j++){
        box(j*.19,.8,-1.09,.078,.092,.064,0x8b7971);
        quad([j*.156-.152,.38,-1.082],[j*.156+.006,.67,-1.082],
          [j*.156+.097,.67,-1.082],[j*.156-.062,.38,-1.082],yellow);
      }
      begin('lifting'+suffix);
      box(0,.41,0,12.7,.68,2.73,yellow);
      box(0,1.09,0,7.68,.71,1.07,steel);
      box(0,-1.28,0,12.2,2.57,2.445,0,255);
      for(const k of sides){
        box(0,-.066,k*1.238,12.19,.16,.05,black);
        box(0,-2.49,k*1.238,12.19,.14,.05,slate);
        for(let j=-5;j<=5;j++){
          const u=j*1.074;
          quad([u-.42,.156,k*1.37],[u+.01,.68,k*1.37],
            [u+.495,.68,k*1.37],[u+.076,.156,k*1.37],black);
        }
        for(const m of sides){
          box(k*5.89,.063,m*1.19,.42,1.104,.51,slate);
          box(k*5.89,.26,m*1.466,.24,.19,.05,0xffc147,83);
          line([k*1.05,1.29,m*.41],[k*5.33,.75,m*1.016],.074,steel);
          box(k*6.12,-1.28,m*.59,.05,2.47,1.11,0,255);
          for(const dz of [.31,.88])line([k*6.18,-2.39,dz*m],[k*6.18,-.14,dz*m],.036,white);
        }
        for(let j=-13;j<=13;j++){
          const u=j*.399;
          if(far)panel(u,-1.28,k*1.258,.067,2.22,0,0x3e4041);
          else box(u,-1.28,k*1.236,.122,2.22,.051,0,255);
          if(!far)box(u-.076,-1.28,k*1.245,.028,2.22,.025,black);
        }
        box(4.7,-.57,k*1.279,.69,.338,.037,white);
      }
      begin('dockGuard'+suffix);
      // Balises rabattables sur la base en béton des bornes du quai.
      box(0,.945,0,.92,.12,.92,black);
      for(const z of [-.34,.34])line([0,1,z],[0,2.06,z],.046,yellow);
      box(0,1.72,0,.116,.76,.91,yellow);
      for(const k of sides){
        for(let j=-1;j<=1;j++){
          const z=j*.266;
          quad([k*.067,1.4,z-.165],[k*.067,2.08,z+.024],
            [k*.067,2.08,z+.159],[k*.067,1.4,z-.026],black);
        }
        box(k*.074,1.215,0,.041,.19,.717,0xf5d58f,12);
      }
      box(0,2.15,0,.256,.106,.257,black);
      oval(0,2.27,0,.107,.146,.107,0xff8125,148,far?4:8);
      begin('access'+suffix);
      // Palier de visite du portique, garde-corps et coffret électrique.
      box(0,4.29,0,3.43,.24,3.25,slate);
      box(0,4.43,0,3.48,.076,3.3,yellow);
      for(const k of sides){
        if(far){
          line([k*1.68,5.48,-1.6],[k*1.68,5.48,1.6],.048,yellow);
          line([-1.68,5.48,k*1.61],[1.68,5.48,k*1.61],.048,yellow);
          line([k*1.68,4.46,k*1.6],[k*1.68,5.48,k*1.6],.055,yellow);
          box(k*1.46,4.07,-1.36,.46,.223,.38,0xffdc9f,41);
          continue;
        }
        for(let j=-1;j<=1;j++){
          line([k*1.68,4.46,1.6*j],[k*1.68,5.48,1.6*j],.041,yellow);
          line([0,4.46,k*1.61],[0,5.48,k*1.61],.041,yellow);
        }
        for(const h of [4.956,5.484]){
          line([-1.68,h,k*1.61],[1.68,h,k*1.61],.043,yellow);
          line([k*1.68,h,-1.61],[k*1.68,h,1.61],.043,yellow);
        }
        for(const z of [-1.36,1.36])
          line([k*.621,3.15,z*.5],[k*1.59,4.23,z],.113,steel);
        box(k*1.46,4.07,-1.36,.46,.223,.38,black);
        box(k*1.46,3.942,-1.36,.384,.046,.311,0xffd88a,100);
        box(k*1.46,4.071,-1.56,.35,.123,.044,0xffda86,46);
        box(k*.386,1.7,-1.13,.711,1.61,.507,0xc8863a);
        if(!far)for(let i=0;i<7;i++)
          box(k*.386,1.27+i*.116,-1.393,.528,.04,.044,black);
      }
      tube([[-.44,2.35,-1.29],[-1.04,2.67,-1.01],[-1.08,3.84,-.72],[-1.1,4.34,-.5]],.081,black);
      begin('mooring'+suffix);
      for(const k of [0,.166]){
        const path=[];
        for(let i=0;i<=9;i++){
          const f=i/9;
          path.push([k+9.34*f,.59+5.16*f-1.03*sin(f*PI),6.25*f]);
        }
        tube(path,.071,0xcba374,0,far?4:7);
      }
      if(!far)for(let j=0;j<4;j++)ring(0,.092+j*.089,0,.492,.436,.049,0xb38259,0,true,15);
      box(9.39,5.68,6.021,.92,.49,.34,black);
      box(9.39,5.88,5.86,.74,.036,.06,yellow);
    }
    begin('sheaves');
    box(0,.92,0,5.49,1.62,5.9,white);
    box(0,1.31,0,5.62,.47,6.19,slate);
    for(const k of sides){
      box(0,.18,k*2.92,5.56,.27,.248,yellow);
      for(const x of [-2,0,2])box(x,.53,k*3.01,.49,.21,.106,0xffb558,89);
      box(k*2.79,.73,0,.07,.48,4.6,0x243544);
    }
    begin('liftRopes');
    for(const k of sides)for(const j of sides){
      // Hauteur variable. Les extrémités sont fixées au chariot et au palonnier.
      line([k*3.37,0,j*.43],[k*2.37,1,j*2.19],.051,black);
      line([k*1.28,0,j*.43],[k*2.11,1,j*2.19],.041,black);
    }
    // Simplifier à distance les ferrures déjà présentes dans pieces.bin.
    // Garder le contour et la position des reflets de chaque hublot.
    begin('portholeFar');
    for(let i=0;i<8;i++){
      const p=(j,r,z)=>[r*cos(j*PI/4),r*sin(j*PI/4),z];
      quad(p(i,.359,-.141),p(i+1,.359,-.141),p(i+1,.244,-.18),p(i,.244,-.18),0x946449);
      quad(p(i,.245,-.18),p(i+1,.245,-.18),[0,0,-.18],null,0xffc987,133);
    }
    begin('manifestFar');
    for(const k of sides){
      panel(0,k*1.21,.042,12.16,.09,0,0x3c464b);
      panel(k*6.027,0,.051,.091,2.52,0,0x202126);
    }
    panel(-4.77,.776,.078,1.21,.53,0,0xcbbfa8);
    panel(-4.77,.819,.104,.951,.126,0,black);
    begin('lockersFar');
    for(const k of sides){
      for(const x of [.041,.34,.92,1.19])panel(k*x,0,.098,.062,2.51,0,0x373b40);
      panel(0,k*1.208,.045,2.44,.088,0,0x373b40);
      panel(k*.58,-.443,.139,.81,.077,0,0xc5b39d);
    }
    begin('ribFar');
    for(const k of sides){
      panel(k*6.02,1.29,.149,.092,2.53,0,0x372f2b);
      panel(0,1.3+k*1.24,.142,12.11,.11,0,0x624939);
    }
    panel(-4.63,2.093,.065,1.11,.16,0,0xcbbfa8);
    begin('airLine');
    for(const k of sides){
      const pts=[];
      for(let i=0;i<=16;i++)pts.push([i*3.75,19.07+k*.74-(3.37+.44*k)*sin(i*PI/16),.22*k]);
      for(let j=1;j<pts.length;j++){
        const p=pts[j-1],q=pts[j];
        quad(p,q,[q[0],q[1]+.082,q[2]],[p[0],p[1]+.082,p[2]],black);
      }
    }
    begin('deckRail');
    for(let i=-6;i<=6;i++)panel(i*1.53,6.54,0,.098,1.33,0,white);
    for(const h of [6.42,7.21])line([-9.32,h,0],[9.32,h,0],.045,white);
    for(const k of sides){
      box(k*8.92,5.99,-.12,.743,.542,.31,black);
      box(k*8.92,6.04,-.29,.68,.244,.052,0xffba76,61);
    }
    begin('tanks');
    for(let j=0;j<3;j++){
      const x=j*12.4-12.4,h=24+(j===1?9:0);
      tube([[x,0,0,5.6],[x,h,0,5.6],[x,h+3,0,.26]],5,0xaf9f8c,0,13);
      for(let i=3;i<h;i+=5)tube([[x,i,0],[x,i+.206,0]],5.69,steel,0,13);
      tube([[x,h-5,0],[x,h-3.4,0]],5.72,rust,0,13);
      for(const z of [-5.66,-5.98])line([x,0,z],[x,h,z],.104,slate);
      for(const level of [h,h+1]){
        tube([[x,level-.088,0],[x,level+.088,0]],5.74,level===h?slate:yellow,0,12);
      }
      for(let i=0;i<12;i++){
        const u=x+5.74*cos(i*PI/6),z=5.74*sin(i*PI/6);
        panel(u,h+.5,z,.115,1,0,steel);
      }
      line([x,h+2,0],[x,39,0],.28,steel);
      oval(x,39.14,0,.23,.23,.23,0xfd3925,123,6);
    }
    box(0,38,0,28,1.1,2.74,slate);
    for(let k=-1;k<=1;k++)box(k*11.9,37.52,-1.47,1.3,.22,.22,brass,41);
  }

}
