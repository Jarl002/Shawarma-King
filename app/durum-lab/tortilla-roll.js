/*
 * DURUM LAB – RULLE-MATEMATIK (Mikkels kode)
 * Hvad: formler for, hvordan brødet buer, når det rulles, og hvordan fyldet pakkes ind i rullen.
 */
export const rollRadius = .49;

export const rearRim = -1.53;
export const frontRim = 1.53;

export function rearFold(x) {
  const t = Math.max(0, Math.min(1, (-x - 1.04) / .47));
  return t * t * (3 - 2 * t);
}

export function rollSection(x, angle, thickness = 0, fold = rearFold(x)) {
  const radius = .411 + .012 * Math.cos(angle * 3 + x * 2.4)
    + .009 * Math.sin(angle * 5 - x * 3.5) + thickness;
  const z = Math.sin(angle) * radius * (1 - .38 * fold);
  return {
    y: rollRadius + Math.cos(angle) * radius * (1 - .987 * fold) + z * fold * .092,
    z,
  };
}

export function insideRolledBread(x, y, z) {
  const fold = rearFold(x);
  const acrossY = (y - rollRadius - z * fold * .092) / (1 - .987 * fold);
  const acrossZ = z / (1 - .38 * fold);
  const angle = Math.atan2(acrossZ, acrossY);
  const wall = rollSection(x, angle);
  const radius = Math.hypot((wall.y - rollRadius - wall.z * fold * .092) / (1 - .987 * fold),
    wall.z / (1 - .38 * fold));
  return x >= -1.20 && x <= frontRim + .026 && Math.hypot(acrossY, acrossZ) <= radius - .015;
}

export function packFilling(owners) {
  const groups = new Map();
  owners.forEach((owner, index) => {
    if (!owner) return;
    if (!groups.has(owner)) groups.set(owner, { indices: [], lastUsed: -owners.length });
    groups.get(owner).indices.push(index);
  });
  const targets = [];
  const count = owners.filter(Boolean).length;
  const faceCount = Math.min(24, Math.ceil(count * .4));
  const bodyCount = count - faceCount;
  // Begin at the open end and interleave ingredient types across each cross-section.
  for (let rank = 0; rank < count; rank++) {
    let source;
    let score = -Infinity;
    for (const group of groups.values()) {
      if (!group.indices.length) continue;
      const priority = group.indices.length - group.lastUsed;
      if (priority > score) {
        source = group;
        score = priority;
      }
    }
    const index = source.indices.shift();
    source.lastUsed = rank;
    const face = rank < faceCount;
    const along = face ? 0 : (rank - faceCount) / Math.max(1, bodyCount - 1);
    const angle = rank * 2.399963;
    const spread = face ? Math.sqrt((rank + .35) / faceCount) : Math.sqrt(((rank * 7) % 13) / 13);
    const endTaper = 1 - .31 * along ** 6;
    const radius = (face ? .326 : .278) * spread * endTaper;
    const x = face ? 1.41 + .074 * Math.cos(rank * 4.1) - spread * .05 : 1.25 - along * 2.39;
    const fold = rearFold(x);
    targets[index] = {
      x,
      y: .49 + Math.sin(angle) * radius * (1 - .987 * fold)
        + Math.cos(angle) * radius * (1 - .38 * fold) * fold * .092,
      z: Math.cos(angle) * radius * (1 - .38 * fold),
      angle,
      scale: (face ? 1.10 : .94) * endTaper,
    };
  }
  return targets;
}

export const mouthPieces = 96;

export function packMouth(owners) {
  const sources = owners.flatMap((owner, index) => owner ? [index] : []);
  if (!sources.length) return [];
  const layerSize = mouthPieces / 2;
  return Array.from({ length: mouthPieces }, (_, rank) => {
    const layer = Math.floor(rank / layerSize);
    const index = rank % layerSize;
    const angle = index * 2.399963 + layer * 1.1;
    const radius = .363 * Math.sqrt((index + .5) / layerSize);
    return {
      source: sources[Math.floor(((rank * 73) % mouthPieces) * sources.length / mouthPieces)],
      x: 1.24 + layer * .126 + .065 * Math.sin(rank * 3.75),
      y: rollRadius + Math.sin(angle) * radius,
      z: Math.cos(angle) * radius,
      angle,
      scale: .58 + .14 * Math.cos(rank * 2.7),
    };
  });
}
