import { create } from "zustand";

export const ingredients = [
  { id: "meat", name: "Shawarma", detail: "Fast portion", color: "#db9250", icon: "meat" },
  { id: "lettuce", name: "Icebergsalat", detail: "Sprøde blade", color: "#a7bd57", icon: "leaf", weight: 3 },
  { id: "tomato", name: "Tomat", detail: "Saftige skiver", color: "#f57463", icon: "tomato", weight: 2 },
  { id: "onion", name: "Løg", detail: "Tynde ringe", color: "#dfcfb2", icon: "onion", weight: 2 },
  { id: "cabbage", name: "Rødkål", detail: "Fint snittet", color: "#c38abc", icon: "cabbage", weight: 3 },
  { id: "chili", name: "Chili", detail: "Stærk sauce", color: "#f16c56", icon: "sauce" },
  { id: "garlic", name: "Hvidløg", detail: "Hvidløgssauce", color: "#e5bf69", icon: "sauce" },
  { id: "sauce", name: "Dressing", detail: "Cremefraiche", color: "#f2f1e7", icon: "sauce" },
];

export const solidIngredients = ingredients.filter(({ icon }) => icon !== "sauce");

export const CAPACITY = 100;
export const MEAT_PORTION = 40;

export const EXTRA_MEAT_PORTION = 60;

export function allocate(selected, extraMeat = false) {
  const meat = selected.includes("meat") ? (extraMeat ? EXTRA_MEAT_PORTION : MEAT_PORTION) : 0;
  const available = CAPACITY - meat;
  const active = solidIngredients.filter(({ id }) => id !== "meat" && selected.includes(id));
  const total = active.reduce((sum, item) => sum + item.weight, 0);
  const portions = active.map(({ id, weight }) => {
    const weightedCapacity = weight * available;
    return { id, percent: Math.floor(weightedCapacity / total), remainder: weightedCapacity % total };
  });
  const remaining = available - portions.reduce((sum, item) => sum + item.percent, 0);
  portions.sort((a, b) => b.remainder - a.remainder).slice(0, remaining)
    .forEach((item) => item.percent++);
  const allocation = Object.fromEntries(portions.map(({ id, percent }) => [id, percent]));
  if (meat) allocation.meat = meat;
  return allocation;
}

export const useRecipe = create((set) => ({
  selected: [],
  extraMeat: false,
  toggle: (id) => set(({ selected, extraMeat }) => ({
    selected: selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
    extraMeat: id === "meat" ? false : extraMeat,
  })),
  toggleExtraMeat: () => set(({ selected, extraMeat }) => ({
    selected: selected.includes("meat") ? selected : [...selected, "meat"],
    extraMeat: !extraMeat,
  })),
  clear: () => set({ selected: [], extraMeat: false }),
}));
