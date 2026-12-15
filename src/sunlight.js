// Carte projetée sur le sol. Même repère pour les objets de la bibliothèque,
// la chaussée et la voiture, même quand l'origine du moteur vient de glisser.
// On ne redessine les silhouettes qu'après un changement de quartier, un
// déplacement important ou le retrait d'un objet par le moteur de collision.
import {Program} from './glx.js';
import {HEAD} from './sh_common.js';
import {MONDE} from './monde.js';

const draw=HEAD+`
layout(location=0) in vec3 pos;
layout(location=3) in vec4 pivot;
layout(location=4) in vec4 scale;
uniform vec3 uExtent;
uniform vec4 uField;
uniform vec2 uSlope;
void main(){
  float s=sin(pivot.w), c=cos(pivot.w);
  vec3 p=pos*uExtent*scale.xyz;
  if(scale.w>.5)p=p.zyx;
  vec2 xz=pivot.xz+mat2(s,c,c,-s)*p.xz;
  float h=pivot.y+p.y;
  gl_Position=vec4((xz-uField.xy-h*uSlope)*(2.*uField.z),-h/48.,1.);
}`;
const blank=HEAD+'void main(){}';
// Une projection statique des lampes des quais ou des boutiques complète
// les ombres du soleil sur la côte et dans le canyon.
const shapes=new Set('roadRail dockFence canopy rod pole banc slats back backHalf leg lounger planter spray flowerbed timberPost timberRoof cabana steelSeat steelLegs steelBack bistro cafe awning marquise pedestal counter barTop rack surf rescue lifeline hobie0 hobie1 bin cactus cactArm pump island crate tyre pallet bollard drum wheel lamp yatai vend column nightArcade palmGarden spools freight craneFoot dockGuard hatch access wharf pier agaves pear joshua scree talus sage yucca sandstone sandstoneB scrub thatch rim tiki vistaPier dryGrass fanPalm piping conduit windArch fin0 fin1 fin2'.split(' '));
export class Sunlight{
  constructor(gl,touch){
    this.gl=gl;
    this.pass=new Program(gl,draw,blank,'empreintes');
    this.size=touch?896:1536;
    this.span=touch?128:176;
    this.field=new Float32Array(4);
    this.slope=new Float32Array(2);
    this.map=gl.createTexture();
    this.target=gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D,this.map);
    const set=(key,v)=>gl.texParameteri(gl.TEXTURE_2D,key,v);
    set(gl.TEXTURE_MIN_FILTER,gl.LINEAR);set(gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    set(gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);set(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    set(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    set(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,this.size,this.size);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.map,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
    this.ready=false;
  }
  // Éviter de synchroniser le GPU en plein envoi des shaders du jeu.
  check(){
    const gl=this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.target);
    this.ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    if(!this.ready){
      // Carte neutre, y compris si le pilote manque de mémoire au démarrage.
      gl.activeTexture(gl.TEXTURE10);
      gl.deleteFramebuffer(this.target);
      gl.deleteTexture(this.map);
      this.map=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.map);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,1,1);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
  }
  // La carte de carrosserie est calculée dans le repère de la voiture.
  // En ligne droite, sa translation ne change rien au résultat. Tolérance
  // d'un texel au bord du volume, deux images de réutilisation au plus.
  refreshBody(frame,rot,sun,steer,dynamic){
    if(dynamic){this.bodyFrame=undefined;return true}
    const x=rot[0]*sun[0]+rot[1]*sun[1]+rot[2]*sun[2];
    const y=rot[3]*sun[0]+rot[4]*sun[1]+rot[5]*sun[2];
    const z=rot[6]*sun[0]+rot[7]*sun[1]+rot[8]*sun[2];
    const dx=x-this.lx,dy=y-this.ly,dz=z-this.lz;
    if(frame-this.bodyFrame<3&&Math.abs(steer-this.turn)<.04&&
       dx*dx+dy*dy+dz*dz<4/(512*512))return false;
    this.lx=x;this.ly=y;this.lz=z;this.turn=steer;this.bodyFrame=frame;
    return true;
  }
  uniforms(p){
    if(p.has('uStreetDepth'))p.set('uStreetDepth',10).set('uField',this.field).set('uSlope',this.slope);
  }
  refresh(set,eye,version){
    const {gl,span,size,field:f,slope:r}=this;
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D,this.map);
    gl.activeTexture(gl.TEXTURE0);
    if(!this.ready || !set.active)return;
    if(version===this.version&&Math.max(Math.abs(eye[0]-f[0]),Math.abs(eye[2]-f[1]))<span*.123)return;
    this.version=version;
    const {origin,sun}=set.w,cell=span/size;
    const snap=(v,o)=>Math.round((v+o)/cell)*cell-o;
    f[0]=snap(eye[0],origin.x);f[1]=snap(eye[2],origin.z);
    f[2]=1/span;f[3]=1/size;
    if(MONDE.id==='port'){r[0]=-.86;r[1]=.52}
    else if(MONDE.nuit){r[0]=.64;r[1]=.29}
    else {r[0]=sun[0]/sun[1];r[1]=sun[2]/sun[1]}
    for(const a of set.list){
      if(!shapes.has(a.m.key))continue;
      const height=a.sy*a.m.y,reach=a.rad+span*.5;
      const x=a.x-f[0]-r[0]*a.y,z=a.z-f[1]-r[1]*a.y;
      if(Math.abs(x)>reach+Math.abs(r[0])*height||Math.abs(z)>reach+Math.abs(r[1])*height)continue;
      set.put(a.m.sky||a.m.far||a.m,a.x,a.y,a.z,a.th,a.sx,a.sy,a.sz,a.col,a.swap);
    }
    // Ossature des postes de secours, gradins et murs des échoppes
    // encore représentés par le maillage commun des bâtiments.
    const B=set.proxy,m=set.library.shadeProxy;
    for(let i=0;i<set.n*16;i+=16){
      if(B[i+7]!==6||B[i+1]>4.5||B[i+5]>10.1||B[i+4]>8||B[i+6]>7)continue;
      const x=B[i],z=B[i+2],h=B[i+5],y=B[i+1]+h*.5;
      if(Math.abs(x-f[0]-r[0]*y)>span*.5+12 || Math.abs(z-f[1]-r[1]*y)>span*.5+12)continue;
      set.put(m,x,y,z,B[i+3],B[i+4],h,B[i+6]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.target);
    gl.viewport(0,0,size,size);
    gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.pass.use().set('uField',f).set('uSlope',r);
    set.flush(this.pass);
    gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
}
