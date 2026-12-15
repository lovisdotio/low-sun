// Le repère (s, hauteur, d) est aussi celui de Casse. Une entrée correspond
// à une pièce physique, avant le choc puis pendant le vol de ses fragments.
export function piece(type,B,i) {
  const x=B[i+4], h=B[i+5], z=B[i+6], style=B[i+7];
  switch(type) {
    case 'chaise': return h>.8?'bistro':h<.12?'steelSeat':z<.1?'steelBack':'steelLegs';
    case 'table': if(h>.65 && x>.72)return 'cafe';if(x<.15)return 'pedestal';if(h<.11)return 'roundTop';break;
    case 'transat':return 'lounger';
    case 'planches':return h>1.7?'surf':'rack';
    case 'kiosque':
      if(h>2.4 && Math.abs(x-3.4)<.02)return 'cabana';
      if(style===6&&Math.abs(x-4.4)<.02&&Math.abs(z-3.6)<.02&&h<.2)return 'timberRoof';
      if(style===6&&Math.abs(x-.14)<.01&&Math.abs(z-.14)<.01&&Math.abs(h-2.5)<.02)return 'timberPost';
      if(style===8)return 'awning';
      break;
    case 'serviette':return 'towel';
    case 'bar':
      if(style===9)return 'canopy';
      if(style===5)return 'bulb';
      if(x>3)return h>.7?'counter':'barTop';
      if(h>2)return 'rod';
      break;
    case 'distrib':if(h>1.7)return 'soda';break;

    case 'banc':
      if (Math.max(x,z)<0.52) return 'leg';
      if (h<0.15) return 'slats';
      if (Math.min(x,z)<0.18) return h>0.64?'back':'backHalf';
      return 'banc';
    case 'fut': case 'tonneau': return h>0.24?'drum':'hoop';
    case 'pneus': return 'tyre';
    case 'chariot':
      if (Math.abs(x-0.5)<0.01 && z<0.3) return 'wheel';
      if (h<0.16 && x>1 && z>0.85 && B[i+1]<1) return 'pallet';
      break;
    case 'velo': if(h<.11&&Math.max(x,z)>.8)return 'touring'; if(h>0.53 && Math.max(x,z)>0.54) return 'spoke'; break;
    case 'caisse': if(h<0.1) break; return h<0.21?'pallet':(Math.min(x,z,h)<0.9?'crate':null);
    case 'corbeille': return h<0.2?'top':'bin';
    case 'parcmetre': return h>0.6?'rod':'meter';
    case 'borne': return h>0.42?'hydrant':'rod';
    case 'pompe': return h>1?'pump':style===5?'meterGlass':'island';
    case 'cactus': return x>h?'cactArm':'cactus';
    case 'rocher':
      if(style===6)return h>3?'beacon':h<.5?'beaconLens':'quayPier';
      return B[i+11]>.46?'sandstone':'sandstoneB';
    case 'bitte': return 'bollard';
    case 'cone': if (h>0.25)return 'cone1'; if(h>0.16)return 'cone3'; if(h>0.08)return 'cone2';break;
    case 'potelet': return 'rod';
    case 'poteau': case 'panneau': case 'feu':
      if(h>2 && x<0.5 && z<0.5)return 'rod';break;
    case 'lampe': case 'lampadaire':
      if(h>1.6 && x<0.35 && z<0.35)return 'pole';
      if(h<0.25 && z>0.36 && x>0.23 && style===5)return 'lamp'; break;
    case 'bac':if(h>.9 && style===7)return 'planter';
    // Dans les bacs composés, la terre et les fleurs suivent le morceau du haut.
    case 'jardiniere': if(style===7 || (h<.4 && h>.21 && B[i+1]>.28))return 'flowerbed';break;
    case 'haie': if(style===7&&x<3.2&&z<3.2)return Math.abs(B[i+8]-.28)<.001?'scrub':'spray';break;
    case 'parasol':case 'parasolT': if(style===9)return 'canopy';if(h>1.2 && x<0.14)return 'rod';break;
    case 'marquise': if(h<0.45 && x>2)return 'marquise'; break;
    case 'auvent':case 'auventT': if(style===8)return 'awning'; break;
    case 'boiteLettres': if(x<0.15)return 'rod'; if(h>0.2)return 'mailbox'; break;
    case 'barriere': if(style===10 && x>5)return 'fence'; break;
    case 'kayak': if(x>2)return 'boat'; break;
    case 'botte':
      if(h<0.95 && x>1.95) return 'bovine';
      if(h<0.6 && x>0.51)return 'head';
      if(x<0.25)return 'rod';
      if(h>0.95 && z<0.9)return 'hay'; break;
    case 'enseigne':
      if(style===5 && x>2.75 && h>.3 && h<.76 && z<.33)
        return 'marquee'+(Math.abs(Math.round(B[i+12]*1.21))%6);
      break;
    case 'neon':
      if(style===18 && h>3.1 && x<0.3 && z>1.1)return 'sign'+(2+Math.abs(Math.floor(B[i+11]*37))%3);
  }
  return null;
}

export const crosswise=(key,x,z)=>(key==='bentMetal'||key==='splinter'||key==='planter'||key==='touring'||key==='spoke'||key==='slats'||key==='back'||key==='backHalf')?z>x:
  key==='leg'?x>z:key.startsWith('sign');

export function brokenPiece(key) {
  if (!key) return null;
  if(key==='timberPost')return 'splinter';
  if(key==='timberRoof'||key==='cabana'||key==='rack')return 'slats';
  if(key==='touring')return 'rod';
  if(key==='soda')return 'hoard';
  if(key==='surf'||key==='lounger')return 'slats';
  if(key.startsWith('sandstone'))return 'rock';
  if(key==='planter')return 'slats';
  if(key==='counter'||key==='barTop')return 'slats';

  if (key.startsWith('sign')) return 'hoard';
  if (key==='bovine'||key==='boat')return null;
  if (key==='island')return 'concrete';
  if (key==='banc')return 'seatPart';
  if (key==='back')return 'backPart';
  if (key==='fence')return 'fencePart';
  if (key==='pole')return 'rod';
  return key;
}
