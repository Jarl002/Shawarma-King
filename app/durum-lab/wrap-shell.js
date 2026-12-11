/*
 * DURUM LAB – BRØDETS FORM (Mikkels kode)
 * Hvad: brødet som et net af punkter, der kan bøjes fra fladt til rullet (deformWrapShell).
 */
import * as THREE from "three";
import { frontRim, rearRim, rollSection } from "./tortilla-roll";

const rows = 68;
const columns = 100;
const verticesPerSurface = (rows + 1) * (columns + 1);
const overlap = Math.PI + .29;
const rearFace = rearRim + .158;

const smooth = (value) => value * value * (3 - 2 * value);

export function createWrapShell() {
  const starts = [];
  const finishes = [];
  const uv = [];
  const indices = [];
  for (let layer = 0; layer < 2; layer++) {
    for (let row = 0; row <= rows; row++) {
      const u = row / rows * 2 - 1;
      const along = u < 0 ? -u * rearRim : u * frontRim;
      for (let column = 0; column <= columns; column++) {
        const v = column / columns * 2 - 1;
        const x = u * Math.sqrt(1 - v * v * .5) * 2.04;
        const z = v * Math.sqrt(1 - u * u * .5) * 2.04;
        const dome = .040 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 2.04 ** 2));
        const wave = .025 * Math.sin(x * 5 + z * 2) * Math.cos(z * 4);
        starts.push(x, (layer ? -.018 : .019) + dome + wave, z);
        uv.push(.5 + x / 4.22, .5 + z / 4.22);

        const tail = smooth(Math.max(0, (-u - .79) / .21));
        const mouth = smooth(Math.max(0, (u - .89) / .11));
        const angle = Math.PI - v * THREE.MathUtils.lerp(overlap, Math.PI + .012, tail);
        const outerLap = smooth(Math.max(0, (v - .86) / .14));
        const innerLap = smooth(Math.max(0, (-v - .78) / .22));
        const thickness = .038 - .020 * mouth - .025 * outerLap;
        const lapRelief = (layer ? .012 : .033) * outerLap - .035 * innerLap;
        const relief = (layer ? thickness : -.004) + lapRelief * (1 - tail);
        const curl = .007 * mouth * Math.sin(angle * 3);
        const pleat = Math.sin(angle * 5 + .52) + .43 * Math.sin(angle * 9 - .8);
        const sideTuck = .009 * Math.sin(angle - .46) ** 2;
        const axial = along + curl + tail * (.200 + sideTuck + .002 * pleat);
        const wall = rollSection(along, angle, relief, 0);
        const shoulder = 1 - tail * (.17 + .045 * Math.sin(angle - .46) ** 2);
        const y = .49 + (wall.y - .49) * shoulder + tail * .005 * pleat;
        finishes.push(axial, y, wall.z * shoulder);

        if (row && column) {
          const i = layer * verticesPerSurface + row * (columns + 1) + column;
          const previous = i - columns - 1;
          if (layer) indices.push(previous - 1, i - 1, previous, previous, i - 1, i);
          else indices.push(previous - 1, previous, i - 1, previous, i, i - 1);
        }
      }
    }
  }

  const stitch = (a, b) => indices.push(a, b, a + verticesPerSurface, b, b + verticesPerSurface, a + verticesPerSurface);
  for (let row = 0; row < rows; row++) {
    const i = row * (columns + 1);
    stitch(i, i + columns + 1);
    stitch(i + columns, i + 2 * columns + 1);
  }
  for (let column = 0; column < columns; column++) {
    stitch(rows * (columns + 1) + column, rows * (columns + 1) + column + 1);
  }

  // Continue the outside of the bread into a shallow, wrinkled tuck.
  const tuckRows = 22;
  for (let row = 1; row <= tuckRows; row++) {
    const inset = row / (tuckRows + 1);
    for (let column = 0; column <= columns; column++) {
      const edge = verticesPerSurface + column;
      const i = edge * 3;
      const y = THREE.MathUtils.lerp(finishes[i + 1], .477, inset);
      const z = THREE.MathUtils.lerp(finishes[i + 2], .035, inset);
      const across = y - .49;
      const seam = across - .054 - .51 * z + .54 * z * z;
      const flap = THREE.MathUtils.smoothstep(seam, -.017, .011);
      const crease = Math.exp(-((seam + .021) ** 2) * 2950);
      const envelope = Math.sqrt(1 - (1 - inset) ** 6);
      const face = rearFace + .019 * (1 - flap) + .008 * crease;
      const index = starts.length / 3;
      starts.push(starts[i] + inset * .44, starts[i + 1], starts[i + 2] * (1 - inset));
      finishes.push(THREE.MathUtils.lerp(finishes[i], face, envelope), y, z);
      uv.push(uv[edge * 2] + inset * .08, THREE.MathUtils.lerp(uv[edge * 2 + 1], .52, inset));
      if (column) {
        const previous = row === 1 ? edge : index - columns - 1;
        indices.push(previous - 1, previous, index - 1, previous, index, index - 1);
      }
    }
  }
  const tuckCenter = starts.length / 3;
  starts.push(-1.60, -.008, 0);
  finishes.push(rearFace + .019, .477, .035);
  uv.push(.12, .52);
  for (let column = 0; column < columns; column++) {
    const edge = tuckCenter - columns - 1 + column;
    indices.push(edge, edge + 1, tuckCenter);
  }

  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.Float32BufferAttribute(starts, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, flat: new Float32Array(starts), rolled: new Float32Array(finishes) };
}

export function deformWrapShell(target, flat, rolled, progress) {
  const curvature = progress / .55;
  const radius = 1 / Math.max(curvature, 1e-6);
  const seal = smooth(Math.max(0, Math.min(1, (progress - .44) / .56)));
  for (let i = 0; i < flat.length; i += 3) {
    const x = flat[i];
    const y = flat[i + 1];
    const z = flat[i + 2];
    const angle = z * curvature + z * z * progress * Math.sin(progress * Math.PI) * .14;
    const radial = radius - y;
    const bendY = radius - radial * Math.cos(angle);
    const bendZ = radial * Math.sin(angle);
    target[i] = x + (rolled[i] - x) * seal;
    target[i + 1] = bendY + (rolled[i + 1] - bendY) * seal;
    target[i + 2] = bendZ + (rolled[i + 2] - bendZ) * seal;
  }
}
