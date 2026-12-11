/*
 * DURUM LAB – HVOR FYLDET LIGGER (Mikkels kode)
 * Hvad: 100 faste pladser i tre lag på brødet, og funktioner der fordeler ingredienserne på dem,
 * så kødet ligger samlet og grøntsagerne spredes jævnt.
 */
import { randomSeed } from "./food.js";
import { CAPACITY, solidIngredients } from "./recipe.js";

const vegetables = solidIngredients.filter(({ id }) => id !== "meat");
const random = randomSeed(551);

export const slots = Array.from({ length: CAPACITY }, (_, slot) => {
  const layer = slot < 46 ? 0 : slot < 80 ? 1 : 2;
  const start = [0, 46, 80][layer];
  const count = [46, 34, 20][layer];
  const index = slot - start;
  const angle = index * 2.399963 + layer * .97;
  const radius = Math.sqrt((index + .5) / count);
  const x = Math.cos(angle) * radius * (1.70 - layer * .23) + (random() - .5) * .14;
  const y = .132 + layer * .143 + (random() - .5) * .036;
  const z = Math.sin(angle) * radius * (1.08 - layer * .19) + (random() - .5) * .13;
  const inside = Math.min(1, 1.65 / Math.hypot(x, z));
  return {
    layer,
    x: x * inside,
    y,
    z: z * inside,
  };
});

const fillOrder = slots.map((_, index) => (index * 37) % CAPACITY);
const vegetableOrder = [...fillOrder].sort((a, b) => slots[b].layer - slots[a].layer);
const profiles = {
  meat: { below: .058, above: .087, radius: .24 },
  lettuce: { below: .062, above: .081, radius: .22 },
  tomato: { below: .051, above: .057, radius: .20 },
  onion: { below: .034, above: .048, radius: .19 },
  cabbage: { below: .048, above: .073, radius: .20 },
};

export function settleHeights(owners, scales) {
  const heights = [];
  slots.forEach(({ x, z, layer }, index) => {
    const profile = profiles[owners[index]];
    if (!profile) return;
    const radius = Math.hypot(x, z) / 2.04;
    const rim = radius ** 8 * (.08 + .064 * Math.sin(Math.atan2(z, x) * 3 + .8));
    const wave = .025 * Math.sin(x * 5 + z * 2) * Math.cos(z * 4);
    const bread = .069 * Math.sqrt(Math.max(0, 1 - radius * radius)) + rim + wave;
    let support = bread;
    for (let lower = 0; lower < index && slots[lower].layer < layer; lower++) {
      const base = profiles[owners[lower]];
      if (!base) continue;
      const distance = Math.hypot(x - slots[lower].x, z - slots[lower].z);
      const reach = profile.radius * scales[index] + base.radius * scales[lower];
      if (distance >= reach * .83) continue;
      const contact = 1 - (distance / reach) ** 2;
      support = Math.max(support, heights[lower] + base.above * scales[lower] * contact);
    }
    heights[index] = support + profile.below * scales[index] - .024;
  });
  return heights;
}

// Reserve an elongated mound, with the wider part of the cut resting on the bread.
const meatRank = [];
slots.map(({ x, layer, z }, index) => ({
  index,
  distance: (x / 1.42) ** 2 + (z / .72) ** 2 + layer * (layer === 2 ? 4 : 1.05),
}))
  .sort((a, b) => a.distance - b.distance)
  .forEach(({ index }, rank) => { meatRank[index] = rank; });

function shuffleSlots(indices, random) {
  for (let index = indices.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [indices[index], indices[swap]] = [indices[swap], indices[index]];
  }
  return indices;
}

function assignVegetables(owners, portions, previous, random) {
  const remaining = Object.fromEntries(vegetables.map(({ id }) => [id, portions[id] ?? 0]));
  const capacity = Object.values(remaining).reduce((sum, amount) => sum + amount, 0);
  const selectedSlots = vegetableOrder.filter((index) => !owners[index]).slice(0, capacity);
  // Shuffle within the chosen footprint so portion changes affect different pieces.
  const replacementOrder = previous.length ? shuffleSlots(selectedSlots, random) : selectedSlots;
  for (const index of replacementOrder) {
    const owner = previous[index];
    if (owner && owner !== "meat" && remaining[owner] > 0) {
      remaining[owner]--;
      owners[index] = owner;
    }
  }

  const available = replacementOrder.filter((index) => !owners[index]);
  const additions = Object.fromEntries(vegetables.map(({ id }) => [id, 0]));
  const total = available.length;
  for (const [step, index] of available.entries()) {
    let choice;
    let score = -Infinity;
    for (const { id } of vegetables) {
      const amount = remaining[id] ?? 0;
      const deficit = (step + 1) * amount / total - additions[id];
      if (additions[id] < amount && deficit > score) {
        choice = id;
        score = deficit;
      }
    }
    additions[choice]++;
    owners[index] = choice;
  }
}

export function layout(portions, previous = [], random = Math.random) {
  const owners = slots.map((_, index) => meatRank[index] < (portions.meat ?? 0) ? "meat" : null);
  // Keep the crown of the pile available for vegetables.
  assignVegetables(owners, portions, previous, random);
  return owners;
}
