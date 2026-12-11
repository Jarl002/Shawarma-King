/*
 * DURUM LAB – MADEN SOM 3D-FORMER (Mikkels kode)
 * Hvad: bygger 3D-modellerne af brød, salatblade, kødstrimler, tomat, løg og rødkål i kode
 * (ingen 3D-filer). randomSeed giver "tilfældige" variationer, der er ens hver gang.
 */
import * as THREE from "three";

export const sauces = {
  chili: { palette: ["#7f1a13", "#c6492c"], radius: .031, roughness: .34 },
  garlic: { palette: ["#baa05f", "#e7ce83"], radius: .039, roughness: .45 },
  sauce: { palette: ["#d9d9cf", "#fcfbef"], radius: .039, roughness: .39 },
};

export function randomSeed(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function tortillaAssets() {
  const random = randomSeed(79);
  const size = 768;
  const canvas = document.createElement("canvas");
  const bump = document.createElement("canvas");
  canvas.width = canvas.height = bump.width = bump.height = size;
  const ctx = canvas.getContext("2d");
  const relief = bump.getContext("2d");
  const pixels = ctx.createImageData(size, size);
  const heights = relief.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const grain = (random() - 0.5) * 27;
      const flour = 5 * Math.sin(x * .11 + Math.sin(y * .08) * 3) * Math.sin(y * .13);
      const dough = Math.sin(x * 0.044 + Math.sin(y * .025) * 2) * 4
        + Math.sin(y * .079 + x * .027) * 3 + grain + flour;
      const edge = Math.max(0, Math.hypot(x - size / 2, y - size / 2) / size - .454) * 260;
      pixels.data.set([224 + dough - edge, 188 + dough - edge, 137 + dough - edge, 255], index);
      heights.data.set([128 + dough, 128 + dough, 128 + dough, 255], index);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  relief.putImageData(heights, 0, 0);
  for (let i = 0; i < 430; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 2 + random() ** 3 * 28;
    const strength = random();
    const stretch = .34 + random() * .65;
    const angle = random() * Math.PI;
    for (const [layer, center, edge] of [
      [ctx, `rgba(${strength > .86 ? "54,21,9" : "114,56,22"},${.12 + strength * .57})`, "rgba(151,86,38,0)"],
      [relief, "rgba(238,238,238,.8)", "rgba(189,189,189,0)"],
    ]) {
      layer.save();
      layer.translate(x, y);
      layer.rotate(angle);
      layer.scale(1, stretch);
      const gradient = layer.createRadialGradient(0, 0, 0, 0, 0, radius);
      gradient.addColorStop(0, center);
      gradient.addColorStop(.52, center);
      gradient.addColorStop(1, edge);
      layer.fillStyle = gradient;
      layer.fillRect(-radius, -radius, radius * 2, radius * 2);
      layer.restore();
    }
  }
  for (let i = 0; i < 1450; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = .3 + random() ** 3 * 1.8;
    ctx.fillStyle = i % 4 === 0 ? "#fff3c358" : "#79502540";
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * .57, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.anisotropy = 8;

  const geometry = new THREE.SphereGeometry(2.04, 144, 96);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(z, x);
    const radius = Math.hypot(x, z) / 2.04;
    const rim = 1 + .014 * Math.sin(angle * 9) + .008 * Math.cos(angle * 17);
    const rise = radius ** 8 * (.08 + .064 * Math.sin(angle * 3 + .8));
    const wave = .025 * Math.sin(x * 5 + z * 2) * Math.cos(z * 4)
      + .006 * Math.sin(x * 15 + Math.cos(z * 8)) * Math.cos(z * 13);
    position.setXYZ(i, x * rim, y * .034 + rise + wave, z * rim);
    uv.setXY(i, .5 + x * rim / 4.22, .5 + z * rim / 4.22);
  }
  geometry.computeVertexNormals();
  return { geometry, map, bumpMap };
}

function pigment(geometry, palette, seed, pattern) {
  const random = randomSeed(seed);
  const position = geometry.attributes.position;
  const colors = palette.map((color) => new THREE.Color(color));
  const values = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const amount = THREE.MathUtils.clamp(pattern?.(x, y, z) ?? (.48 + Math.sin(x * 23 + y * 14 + Math.cos(z * 19)) * .26
      + Math.cos(z * 43 - x * 40) * .15 + (random() - .5) * .25), 0, 1);
    const color = colors[0].clone().lerp(colors[1], amount);
    values.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}

function icebergLeaf(variant) {
  const phase = variant * 2.17;
  const geometry = new THREE.PlaneGeometry(1, 2, 40, 30);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const green = new THREE.Color(["#678d35", "#8ba94c", "#779745"][variant]);
  const edgeGreen = new THREE.Color("#b5c976");
  const ribColor = new THREE.Color("#e0e6b6");
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const t = position.getX(i) + .5;
    const across = position.getY(i);
    const edge = Math.abs(across);
    const outline = .31 + .69 * Math.sin(Math.PI * t ** 1.28) ** .68;
    const tear = .79 + .10 * Math.sin(t * 36 + phase + across)
      + .07 * Math.sin(t * 73 + across * 4) + .045 * Math.cos(t * 119 + phase);
    const rib = .028 * Math.sin(t * 5 + phase);
    const scallop = edge ** 3 * (.025 * Math.sin(t * 30 + across) + .013 * Math.cos(t * 53 + phase));
    const folds = .023 * Math.sin(t * 17 - edge * 6 + phase) * edge
      + .046 * edge ** 2 + .058 * (t - .49) ** 2;
    const veinPattern = Math.sin(t * 39 - edge * (6 + t * 5) + across * .58 + phase);
    const vein = Math.exp(-Math.abs(veinPattern) * 13) * (1 - edge * .72);
    const centerRib = Math.exp(-edge * (13 + t * 14)) * (1 - .75 * t);
    const x = (t - .5) * (.41 + variant * .027) + .036 * across * Math.sin(t * 7 + phase);
    const z = across * outline * tear * (.182 + variant * .012) + rib;
    const y = folds + scallop + .016 * Math.sin(t * 10 + phase) + centerRib * .019 + vein * .007;
    position.setXYZ(i, x, y, z);
    const mottled = .25 + .16 * Math.sin(t * 13 + across * 4) * Math.cos(across * 9 + phase);
    color.copy(green).lerp(edgeGreen, mottled + edge * .15)
      .lerp(ribColor, Math.min(.95, centerRib * .82 + vein * .28 + (1 - t) ** 4 * .38))
      .toArray(colors, i * 3);
  }
  geometry.translate(0, -.024, 0);
  geometry.computeVertexNormals();
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function meatStrip(seed) {
  const geometry = new THREE.PlaneGeometry(.6, .26, 36, 24);
  const position = geometry.attributes.position;
  const random = randomSeed(seed * 468);
  const length = .84 + random() * .28;
  const width = .77 + random() * .35;
  const curl = .13 + random() * .27;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getY(i);
    const taper = .58 + .42 * Math.cos(x * 3.8);
    const wave = Math.sin(x * 15 + z * 12 + seed) * .027;
    const ruffle = Math.cos(z * 25 + x * 38) * .008;
    const grain = .0025 * Math.sin(z * 125 + x * 19 + Math.sin(x * 19 + seed) * 2);
    const edge = 1 + .12 * Math.sin(x * 22 + seed) + .077 * Math.cos(x * 53 - z * 9 + seed)
      + .033 * Math.sin(x * 93);
    position.setXYZ(i, x * length + Math.sin(z * 23 + seed) * .019,
      wave + ruffle + x * x * curl + grain + .025 * Math.sin(z * 15 + seed),
      z * taper * width * edge + .025 * Math.sin(x * 14 + seed));
  }
  geometry.computeVertexNormals();
  return pigment(geometry, ["#29150e", "#b5794b"], seed, (x, y, z) => {
    const fibers = Math.sin(z * 115 + x * 14 + Math.sin(x * 21) * 3) * .08;
    const brownedEdge = Math.max(0, Math.abs(z - .023 * Math.sin(x * 14 + seed)) - .058) * 5;
    const char = Math.max(0, Math.sin(x * 51 + z * 51) * Math.cos(z * 44 - y * 30) - .24) * .44;
    return .57 + .22 * Math.sin(x * 23 + y * 18 + seed) + fibers - brownedEdge - char;
  });
}

export function ingredientParts(id, variant) {
  const sphere = (x, y, z) => new THREE.SphereGeometry(1, 26, 14).scale(x, y, z);
  const mat = (color, roughness, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...extra });
  if (id === "lettuce") {
    const surface = mat("#ffffff", .67, { vertexColors: true, side: THREE.DoubleSide,
      clearcoat: .12, clearcoatRoughness: .48 });
    return [[icebergLeaf(variant), surface, [0, 0, 0]]];
  }
  if (id === "meat") {
    const surface = mat("#ffffff", .57, { vertexColors: true, side: THREE.DoubleSide,
      clearcoat: .18, clearcoatRoughness: .48 });
    return [
      [meatStrip(variant + 3), surface, [0, .016, 0]],
      [meatStrip(variant + 3).scale(.98, .83, .91), surface, [0, -.008, 0]],
    ];
  }
  if (id === "onion") {
    const ring = (radius, tube, palette) => {
      const geometry = new THREE.TorusGeometry(radius, tube, 9, 48).rotateX(-Math.PI / 2);
      const points = geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i);
        const z = points.getZ(i);
        const angle = Math.atan2(z, x);
        const wobble = 1 + .045 * Math.sin(angle * 3 + variant) + .024 * Math.cos(angle * 7);
        points.setXYZ(i, x * wobble, points.getY(i) * .59 + .01 * Math.sin(angle * 2 + variant), z * wobble * .8);
      }
      geometry.computeVertexNormals();
      return pigment(geometry, palette, variant);
    };
    const surface = mat("#ffffff", .48, { vertexColors: true, clearcoat: .24 });
    return [
      [ring(.198, .021, ["#aa957b", "#dfcdb2"]), surface, [0, .006, 0]],
      [ring(.183, .016, ["#cec0a3", "#f0e9d8"]), surface, [0, .017, 0]],
      [ring(.137, .018, ["#c1ad8e", "#ebe0c9"]), surface, [.009, .004, .003]],
    ];
  }
  if (id === "cabbage") {
    const geometry = new THREE.PlaneGeometry(.51, .115, 32, 10);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const z = points.getY(i);
      const bend = Math.sin(x * 13 + variant);
      const width = .77 + .23 * Math.cos(x * 32 + variant);
      points.setXYZ(i, x, .033 * bend + .023 * Math.sin(x * 32 + z * 32), z * width + .078 * bend);
    }
    geometry.computeVertexNormals();
    pigment(geometry, ["#46183d", "#be83ae"], variant, (x, y, z) => {
      const center = .078 * Math.sin(x * 13 + variant);
      return .29 + .31 * Math.exp(-Math.abs(z - center) * 90)
        + .2 * Math.sin(x * 33 + y * 19) + .13 * Math.cos(z * 101);
    });
    const surface = mat("#ffffff", .58, { vertexColors: true, side: THREE.DoubleSide, clearcoat: .17 });
    return [[geometry, surface, [0, .027, 0]], [geometry, surface, [.036, .008, -.072]]];
  }
  const scale = 1 + variant * .04;
  const width = .224 * scale;
  const cut = (ratio, height) => {
    const geometry = new THREE.SphereGeometry(1, 48, 24);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const z = points.getZ(i);
      const angle = Math.atan2(z, x);
      const edge = 1 + .045 * Math.sin(angle * 5 + variant)
        + .022 * Math.sin(angle * 11 + variant);
      points.setXYZ(i, x * width * ratio * edge, points.getY(i) * height, z * width * ratio * edge * .88);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const skin = pigment(cut(1, .042), ["#8d231a", "#c8462e"], variant);
  const pulp = pigment(cut(.94, .012), ["#80251b", "#e99b72"], variant, (x, y, z) => {
    const angle = Math.atan2(z / .88, x);
    const radius = Math.hypot(x, z / .88) / width;
    const partition = Math.exp(-Math.abs(Math.sin(angle * (variant % 2 + 2) + variant)) * 7);
    const core = Math.exp(-radius * radius * 9);
    const gel = Math.exp(-((radius - .55) ** 2) * 22) * (1 - partition);
    const fibers = .07 * Math.sin(radius * 44 + angle * 9);
    return .48 + core * .43 + partition * .24 + fibers - gel * .37 + y;
  });
  const parts = [
    [skin, mat("#ffffff", .55, { vertexColors: true, clearcoat: .2 }), [0, 0, 0]],
    [pulp, mat("#ffffff", .47, { vertexColors: true, clearcoat: .36, clearcoatRoughness: .31 }), [0, .036, 0]],
  ];
  const seeds = new THREE.BufferGeometry();
  const seedShape = new THREE.SphereGeometry(1, 9, 6).scale(.016, .004, .008);
  const seedRandom = randomSeed(152 + variant + 11);
  const seedPositions = [];
  const seedIndices = [];
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9 + (seedRandom() - .5) * .5;
    const radius = .055 + seedRandom() * .063;
    const source = seedShape.attributes.position;
    for (let j = 0; j < source.count; j++) {
      seedPositions.push(Math.cos(angle) * (radius + source.getX(j)) - Math.sin(angle) * source.getZ(j),
        source.getY(j), Math.sin(angle) * (radius * .88 + source.getX(j)) + Math.cos(angle) * source.getZ(j));
    }
    for (const index of seedShape.index.array) seedIndices.push(index + i * source.count);
  }
  seedShape.dispose();
  seeds.setAttribute("position", new THREE.Float32BufferAttribute(seedPositions, 3));
  seeds.setIndex(seedIndices);
  seeds.computeVertexNormals();
  parts.push([seeds, mat("#e6ae7a", .52), [0, .047, 0]]);
  return parts;
}
