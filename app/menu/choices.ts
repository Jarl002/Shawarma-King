import { defaultIngredients, ingredients, proteins, sauces } from "./options";

export type Protein = (typeof proteins)[number];
export type Ingredient = (typeof ingredients)[number];
export type Sauce = (typeof sauces)[number];

export const EXTRA_PROTEIN_PRICE = 39;
export const COMBO_PRICE = 80;

export type DishChoices = {
  protein: Protein | null; // null = without protein (only possible in Durum Lab)
  ingredients: readonly Ingredient[];
  sauces: readonly Sauce[];
  extraProtein: boolean;
  comboDrink: string | null;
};

// The cart line text for a customizable dish. Shared by the product page and Durum Lab,
// so the same dish looks the same in the cart no matter where it was built.
export function describeChoices(choices: DishChoices) {
  const lines: string[] = [
    choices.protein ?? "Uden protein",
    ...ingredients.filter((item) => choices.ingredients.includes(item)),
    ...ingredients
      .filter((item) => defaultIngredients.includes(item) && !choices.ingredients.includes(item))
      .map((item) => `uden ${item.toLowerCase()}`),
    ...sauces.filter((item) => choices.sauces.includes(item)),
    ...(choices.sauces.length === 0 ? ["Uden dressing og sauce"] : []),
  ];
  if (choices.extraProtein) lines.push("Ekstra protein");
  if (choices.comboDrink) lines.push(`Pommes og ${choices.comboDrink}`);
  return lines;
}

export function dishPrice(basePrice: number, choices: Pick<DishChoices, "extraProtein" | "comboDrink">) {
  return basePrice + (choices.extraProtein ? EXTRA_PROTEIN_PRICE : 0) + (choices.comboDrink ? COMBO_PRICE : 0);
}
