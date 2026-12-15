// Toutes les positions sont dans le repère du rendu. Le test est conservateur :
// une sphère qui touche le bord doit toujours passer, même en plein tonneau.
export function visible(view, x, y, z, radius) {
  const {pos, f, r, u, tanX, tanY} = view;
  x -= pos[0]; y -= pos[1]; z -= pos[2];
  const d = x * f[0] + y * f[1] + z * f[2];
  if (d < -radius) return false;
  return Math.abs(x*r[0] + y*r[1] + z*r[2]) <= (d + radius)*tanX + radius
      && Math.abs(x*u[0] + y*u[1] + z*u[2]) <= (d + radius)*tanY + radius;
}

// La couronne est mobile. Inclure les palmes, le tronc et sa courbure.
export function visibleTrees(view, trees, count, out) {
  let n = 0;
  for (let i = 0; i < count * 8; i += 8) {
    const h = trees[i+3] * 0.5;
    const radius = Math.abs(h) + 10 * Math.abs(trees[i+7]) + Math.abs(trees[i+5]) + Math.abs(trees[i+6]) + 1;
    if (!visible(view, trees[i], trees[i+1] + h, trees[i+2], radius)) continue;
    for (let k = 0; k < 8; k++) out[n++] = trees[i+k];
  }
  return n / 8;
}

// Chaque face du reflet voit une pyramide à 90°. Une marge pour le mouvement
// de la voiture permet de garder les mêmes instances sur le GPU entre deux
// reconstructions du décor. Garder aussi les volumes animés et inclinés.
export const REFLECTION_MARGIN = 48;
export function reflectedBoxes(face, pos, boxes, count, out) {
  const axis = face >> 1, side = (face & 1) ? -1 : 1;
  const b = (axis + 1) % 3, c = (axis + 2) % 3;
  let n = 0;
  for (let i = 0; i < count * 16; i += 16) {
    const style = boxes[i+7];
    const distance = (boxes[i+axis] - pos[axis]) * side;
    const span = Math.max(Math.abs(boxes[i+b] - pos[b]), Math.abs(boxes[i+c] - pos[c]));
    // L'origine est au pied de la boîte. La marge porte sur l'axe et
    // les deux coordonnées transversales. Les styles spéciaux se déplacent.
    const extent = Math.abs(boxes[i+4]) + Math.abs(boxes[i+6]) + 2 * Math.abs(boxes[i+5]);
    if (span > distance + extent + REFLECTION_MARGIN * 2 &&
        !(style > 18.5 && style < 19.5) && !(style > 22.5 && style < 26.5)) continue;
    for (let k = 0; k < 16; k++) out[n++] = boxes[i+k];
  }
  return n / 16;
}
