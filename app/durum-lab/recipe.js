/*
 * DURUM LAB – OPSKRIFTEN (ingredienser og fordeling)
 * Hvad: listen over ingredienser i 3D, hvor meget plads hver får i durummen, og en lille
 * Zustand-store (useRecipe) med de valgte ingredienser.
 * Hvorfor Zustand og ikke useState: både panelet og 3D-scenen skal læse de samme valg, og
 * scenen opdaterer mange gange i sekundet. En store lader komponenterne læse præcis det, de skal bruge.
 * allocate(): fordeler 100 "pladser" i durummen – kødet får en fast portion, grøntsagerne deler resten
 * efter vægt, så en durum altid ser fyldt ud.
 */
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

// De faste ingredienser (alt undtagen saucer). Kun de fylder plads i durummen.
export const solidIngredients = ingredients.filter(({ icon }) => icon !== "sauce");

// Durummen har 100 "pladser". Kød tager 40 (60 med ekstra kød).
export const CAPACITY = 100;
export const MEAT_PORTION = 40;

export const EXTRA_MEAT_PORTION = 60;

// allocate(): fordeler pladserne. Eksempel: kød + salat (vægt 3) + tomat (vægt 2):
// kød = 40, tilbage = 60. Salat får 3/5 af 60 = 36, tomat 2/5 = 24. Resultat { meat: 40, lettuce: 36, tomato: 24 }.
export function allocate(selected, extraMeat = false) {
  // Kødets portion: 0 hvis ikke valgt, ellers 40 eller 60.
  const meat = selected.includes("meat") ? (extraMeat ? EXTRA_MEAT_PORTION : MEAT_PORTION) : 0;
  const available = CAPACITY - meat;
  // De valgte grøntsager og summen af deres vægte.
  const active = solidIngredients.filter(({ id }) => id !== "meat" && selected.includes(id));
  const total = active.reduce((sum, item) => sum + item.weight, 0);
  // Hver grøntsag får sin andel rundet ned (Math.floor). Resten (remainder) huskes.
  const portions = active.map(({ id, weight }) => {
    const weightedCapacity = weight * available;
    return { id, percent: Math.floor(weightedCapacity / total), remainder: weightedCapacity % total };
  });
  // Pladser, der gik tabt ved nedrundingen, gives én ad gangen til dem med størst rest,
  // så summen altid bliver præcis 100.
  const remaining = available - portions.reduce((sum, item) => sum + item.percent, 0);
  portions.sort((a, b) => b.remainder - a.remainder).slice(0, remaining)
    .forEach((item) => item.percent++);
  // Lav listen om til et objekt { lettuce: 36, tomato: 24 } og læg kødet til.
  const allocation = Object.fromEntries(portions.map(({ id, percent }) => [id, percent]));
  if (meat) allocation.meat = meat;
  return allocation;
}

// useRecipe: Zustand-storen. create() laver en hook, som alle komponenter kan læse fra.
// set(...) ændrer storen; alle komponenter, der læser det ændrede felt, tegnes igen.
export const useRecipe = create((set) => ({
  // Startværdier: intet valgt, intet ekstra kød. (configurator.js sætter dem ud fra produktsiden.)
  selected: [],
  extraMeat: false,
  // toggle: slå en ingrediens til/fra. Slås kødet fra/til, nulstilles ekstra kød.
  toggle: (id) => set(({ selected, extraMeat }) => ({
    selected: selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
    extraMeat: id === "meat" ? false : extraMeat,
  })),
  // toggleExtraMeat: slå ekstra kød til/fra. Er kødet ikke valgt, vælges det samtidig.
  toggleExtraMeat: () => set(({ selected, extraMeat }) => ({
    selected: selected.includes("meat") ? selected : [...selected, "meat"],
    extraMeat: !extraMeat,
  })),
  // clear: "Ryd fyld" – fjern alt.
  clear: () => set({ selected: [], extraMeat: false }),
}));
