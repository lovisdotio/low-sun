// Matières des bâtiments et volumes industriels. Chaque monde n'insère que
// ses propres branches dans BOX_FS. Toutes les distances sont en mètres.
import { MONDE } from './monde.js';
const neon=MONDE.id==='neon';
const city=neon || MONDE.id==='cote';

// Les reflets du coupé ne montrent pas les petits détails en seconde
// réflexion. La passe du cube conserve les volumes et les grandes lumières.
const windows=city?`
  if(uSunDisk>.5 && style<=3 && !roof && dist<119.+104.*uQ){
    float nearby=1.-smoothstep(75.+23.*uQ,119.+104.*uQ,dist);
    float incidence=clamp(dFac.z,0.,1.);
    float fresnel=1.-incidence;
    fresnel*=fresnel;
    float floorH=style==2?3.6:(style==1?3.2:3.3);
    float top=mod(y,floorH);
    float story=floor(y/floorH);
    float border=min(u,faceW-u);
    float tower=step(1.5,float(style));
    vec2 at=vec2(u,y);
    vec2 pores=texture(uRelief,at*vec2(.063,.011)+seed).rg-.5;
    if(glass<.98 && style<2){
      // Enduit lavé et cannelures aux angles de l'immeuble. L'arête côté
      // soleil est éclairée, le retour reçoit une bande d'ombre.
      float pilaster=1.-smoothstep(.26,.39+fw.x,border);
      float edge=lineM(border-.315,.016,fw.x);
      float bead=lineM(abs(mod(border,.085)-.042),.015,fw.x)*pilaster;
      float corner=1.-smoothstep(.024,.18+fw.x,border);
      float drip=smoothstep(.5,.98,.51+pores.g+.64*pores.x)*(1.-smoothstep(.2,1.8,H-y));
      float weather=.22*pores.g-.22*drip;
      float shade=smoothstep(floorH-.63,floorH-.11,top);
      float relief=.19*bead*embK+.20*corner-.26*edge-.132*shade+weather;
      col*=1.+(1.-glass)*nearby*relief;
      col+=${neon?'vec3(.08,.249,.37)':'vec3(.51,.26,.097)'}*nearby*edge*embK*(1.-glass)*(.12+.62*fresnel);
    }
    if(glass>.035 && y>.16){
      // Projection du rayon réfléchi sur le front d'en face. Les montants
      // restent immobiles et masquent le reflet lorsque la caméra avance.
      vec2 pane=floor(at/vec2(1.6,floorH));
      vec2 jitter=.018*(hash32(pane+seed*31.).xy-.5);
      float across=mix(32.,61.,seed);
      vec2 view=dFac.xy/max(.125,incidence);
      vec2 mirror=vec2(u+seed*61.,vPos.y)+across*(view+jitter);
      float block=floor(mirror.x/14.);
      float height=3.+32.*hash11(block+seed);
      float mask=1.-smoothstep(height-.33,height+.43+fw.y*4.,mirror.y);
      float frame=1.-smoothstep(.05,.23+fw.x,abs(mod(mirror.x,2.6)-1.3));
      float band=1.-smoothstep(.09,.34+fw.y,abs(mod(mirror.y,3.36)-1.68));
      float amount=glass*nearby*(.16+.57*fresnel+.16*tower)*smoothstep(.115,.29,incidence);
      float light=hash21(vec2(floor(mirror.x/2.6),floor(mirror.y/3.36)));
      float grid=(1.-smoothstep(.025,.136,max(fw.x,fw.y)))*smoothstep(.03,1.45,mirror.y);
      vec2 clouds=texture(uRelief,reflect(I,N).xz*.71+vec2(uTime*.0013,seed)).rg;
      ${neon?`
      vec3 neonSign=mix(vec3(.027,.408,.688),vec3(.926,.046,.214),step(.45,hash11(block+8.)));
      vec3 reflected=mix(vec3(.011,.024,.061),vec3(.08,.13,.255),clouds.r);
      vec3 opposite=vec3(.013,.009,.029)+grid*(vec3(.27,.16,.066)*step(.55,light)*(1.-frame)*(1.-band)
                     +neonSign*(.83*band+.37*frame));
      reflected=mix(reflected,opposite,mask);
      // Plafonniers reculés derrière la baie. Les pièces traversantes
      // restent d'un seul tenant sur trois carreaux.
      vec2 interior=at+view*1.17;
      float occupied=step(.52,hash21(vec2(floor(u/4.8),story)+seed*91.));
      float lamp=lineM(mod(interior.y,floorH)-floorH+.35,.064,fw.y*1.7)*
          lineM(mod(interior.x,2.4)-1.2,.78,fw.x*1.7);
      vec3 tint=mix(vec3(.918,.51,.248),vec3(.38,.691,1.),step(.55,hash11(story+seed*7.)));
      reflected+=tint*2.02*lamp*occupied*embK*step(1.,story);
      col*=1.-amount*(.31+.25*mask);
      `:`
      vec3 reflected=mix(vec3(.047,.248,.474),vec3(1.11,.699,.408),smoothstep(.45,.79,clouds.r+.14*clouds.g));
      vec3 opposite=mix(vec3(.056,.119,.17),vec3(.181,.153,.127),light*.64);
      opposite+=vec3(.21,.129,.07)*grid*max(frame,band);
      reflected=mix(reflected,opposite,mask*.91);
      reflected+=vec3(5.4,3.4,1.53)*pow(max(0.,dot(reflect(I,N),uSunDir)+jitter.x*.22),330.);
      col*=1.-amount*(.32+.3*mask);
      `}
      col+=reflected*amount*(.71+.44*pores.x);
    }
  }
`:'';

const skyway=neon?`
  if(style==6 && vSD.y>12.2 && vSD.y<27.5 && dist<128. && vPos.y<12.7 && !roof){
    float fade=1.-smoothstep(64.,128.,dist);
    vec2 sd=vSD;
    vec2 grit=texture(uRelief,vec2(sd.x*.051,sd.y*.053+vPos.y*.036)).rg-.5;
    float x=abs(mod(sd.x+5.,10.)-5.);
    if(vNL.y<-.9 && vPos.y>8.4){
      float z=abs(abs(sd.y-20.)-4.);
      float on=1.-smoothstep(.076,.128,z);
      float beam=1.-smoothstep(.02,.105,abs(mod(sd.y,1.4)-.7));
      float lamp=on*(1.-smoothstep(.65,.71,x));
      vec3 tube=vec3(.43,.78,1.);
      col*=.87+.51*grit.y-.48*beam;
      col+=tube*(lamp*2.83+.23/(1.+x*x+z*z*6.))*fade;
    }else{
      float seam=lineM(mod(vPos.y,.97)-.485,.013,fw.y);
      float top=1.-smoothstep(0.,4.1,abs(vPos.y-9.44));
      col*=1.+fade*(grit.g*.42-seam*.38*embK);
      col+=fade*(vec3(.018,.057,.134)*top+vec3(.056,.011,.029)*(1.-top))*(.71+grit.x);
    }
  }
`:'';

const docks=MONDE.id==='port'?`
  if(uSunDisk>.5 && (style==20 || style==6 || style==24) && !roof && H>.62 && faceW>.48 && dist<159.){
    vec2 at=vec2(u,y);
    float fade=1.-smoothstep(82.,159.,dist);
    vec2 grit=texture(uRelief,at*vec2(.147,.026)+seed).rg-.5;
    float wear=clamp(.70+grit.x+.8*grit.y,.14,1.);
    float border=min(u,faceW-u);
    vec3 zinc=vec3(.298,.26,.222);
    vec3 paint=vec3(.61,.512,.35);
    if(style==20){
      float fy=mod(y,2.6);
      vec2 local=vec2(u,fy);
      // Poignées de fermeture, charnières et marquage de manutention.
      if(faceW<3.2){
        float latch=abs(mod(u,.61)-.305);
        float handle=lineM(fy-1.09,.035,fw.y)*lineM(latch,.16,fw.x);
        float bar=lineM(latch,.029,fw.x);
        float lip=lineM(u-1.22,.036,fw.x);
        col*=1.-.49*fade*max(lip,lineM(latch-.054,.046,fw.x));
        col=mix(col,zinc,wear*max(bar,handle)*fade);
      }
      if(faceW>4.){
        float zone=rectM(local,vec2(.23,1.84),vec2(1.96,2.26),fw);
        float mark=rectM(local,vec2(faceW-1.44,.58),vec2(faceW-.46,1.42),fw);
        float tr=step(.5,fract((u-fy*.62)*3.2));
        float tag=lineM(mod(fy,.159)-.08,.034,fw.y)*step(.31,hash21(floor(local*vec2(16.,6.29))+seed));
        float plate=step(.57,fract(seed*12.56+floor(y/2.6)*.45));
        col=mix(col,mix(vec3(.026,.021,.028),vec3(.78,.44,.061),tr),wear*zone*plate*fade*embK);
        col=mix(col,paint,wear*mark*tag*embK*fade);
      }
      float edge=1.-smoothstep(.01,.068+fw.y,abs(fy-2.51));
      float sky=pow(1.-sat(-dot(N,I)),3.);
      col+=vec3(.181,.141,.123)*fade*spec*(.27+sky)+zinc*edge*.38*fade;
      col*=1.+fade*(.34*grit.x-.12*(1.-smoothstep(.03,.64,border)));
    }else if(style==6 && W>119. && H>11. && Dp>24. && frontal){
      // Bordé du cargo. Plaques soudées, coulures sous le plat-bord,
      // peinture de ligne de flottaison et numéro de quai au pochoir.
      float sheet=floor(y/1.72);
      float sx=mod(u+3.56*sheet,7.12)-3.56;
      float sy=mod(y,1.72)-.86;
      float seam=max(lineM(sx,.019,fw.x),lineM(sy,.016,fw.y));
      float edge=max(lineM(sx+.043,.021,fw.x),lineM(sy+.039,.018,fw.y));
      float drain=smoothstep(.015,.318,grit.x+.42*grit.y)*(1.-smoothstep(.21,2.81,H-y));
      float plate=hash21(vec2(floor((u+3.56*sheet+3.56)/7.12),sheet));
      float line=lineM(vPos.y-.48,.135,fw.y);
      float rim=1.-smoothstep(.19,1.39,H-y);
      col*=1.+fade*(.32*grit.x+.173*(plate-.5)+embK*(.29*edge-.52*seam)-rim*.46-.45*drain);
      col=mix(col,vec3(.041,.036,.047),fade*.76*(1.-smoothstep(.16,.24,vPos.y)));
      col=mix(col,paint,line*wear*fade*.71);
      float x=mod(faceW-u+5.,40.)-13.;
      vec2 num=vec2(x,vPos.y-1.58);
      float block=rectM(num,vec2(0.),vec2(4.09,2.88),fw);
      vec2 q=vec2(mod(x,2.28),num.y);
      float zero=max(lineM(abs(q.x-.905)-.69,.218,fw.x),lineM(abs(q.y-1.44)-1.23,.211,fw.y));
      float seven=max(lineM(q.y-2.67,.211,fw.y),lineM(q.x-.34-q.y*.464,.215,fw.x+.46*fw.y));
      float digit=x<1.81?zero:step(2.28,x)*seven;
      col=mix(col,vec3(.56,.489,.367),digit*block*fade*wear);
    }else if(H>5. && W<4. && Dp<4. && vSD.y>10.){
      float band=step(.5,fract((u-.66*y)*1.78));
      float zone=rectM(at,vec2(.02,.07),vec2(faceW-.02,1.17),fw);
      col=mix(col,mix(vec3(.018),vec3(.61,.31,.042),band),zone*fade*wear);
      float shine=lineM(border-.08,.036,fw.x);
      col+=vec3(.26,.186,.105)*shine*wear*fade;
    }
  }
`:'';
export const SURFACES=windows+skyway+docks;
