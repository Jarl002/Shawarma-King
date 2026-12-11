/*
 * FÆLLES LOGIK FOR VALG PÅ EN RET (optimering: Durum Lab)
 * Hvad: regner pris og kurv-tekst ud for en ret med protein og fyld, og flytter valgene
 * mellem produktsiden og Durum Lab via adressen (URL-parametre).
 * Hvorfor en egen fil: produktsiden (product-form.tsx) og Durum Lab (configurator.js) skal give
 * PRÆCIS samme pris og tekst i kurven. Står logikken ét sted, kan de ikke komme ud af trit.
 */
import { defaultIngredients, ingredients, proteins, sauces } from "./options";

// Typer lavet ud fra listerne i options.ts. Protein = "Oksekød" | "Lam" | "Kylling" | "Falafel".
export type Protein = (typeof proteins)[number];
export type Ingredient = (typeof ingredients)[number];
export type Sauce = (typeof sauces)[number];

// Priserne på tilvalg står som konstanter ét sted, så de ikke skrives forskellige steder.
export const EXTRA_PROTEIN_PRICE = 39;
export const COMBO_PRICE = 80;

// TYPE: alt, man kan vælge på en ret, samlet i ét objekt.
export type DishChoices = {
  protein: Protein | null; // null = uden protein (kun muligt i Durum Lab)
  ingredients: readonly Ingredient[]; // det valgte grønt
  sauces: readonly Sauce[]; // de valgte saucer
  extraProtein: boolean; // ekstra protein ja/nej
  comboDrink: string | null; // navnet på sodavanden, hvis "Med pommes og sodavand" er slået til
};

// describeChoices(): laver valgene om til teksten i kurven,
// fx ["Kylling", "Iceberg", "Tomat", "uden løg", "Cremefraiche"].
// Fravalgt standard-fyld skrives som "uden …", så køkkenet ser det med det samme.
export function describeChoices(choices: DishChoices) {
  // Listen bygges i fem dele, sat efter hinanden med ... (spread):
  const lines: string[] = [
    // 1. Proteinet. ?? = er protein null, skriv "Uden protein".
    choices.protein ?? "Uden protein",
    // 2. Det valgte grønt, i samme rækkefølge som i options.ts.
    ...ingredients.filter((item) => choices.ingredients.includes(item)),
    // 3. Standard-grønt, der er fravalgt → "uden løg" osv. (toLowerCase gør teksten til små bogstaver: "Løg" → "løg").
    ...ingredients
      .filter((item) => defaultIngredients.includes(item) && !choices.ingredients.includes(item))
      .map((item) => `uden ${item.toLowerCase()}`),
    // 4. De valgte saucer.
    ...sauces.filter((item) => choices.sauces.includes(item)),
    // 5. Ingen saucer valgt → skriv det tydeligt. Ellers tilføjes ingenting ([] = tom liste).
    ...(choices.sauces.length === 0 ? ["Uden dressing og sauce"] : []),
  ];
  // Tilvalgene tilføjes til sidst med push (lægger noget bag i listen).
  if (choices.extraProtein) lines.push("Ekstra protein");
  if (choices.comboDrink) lines.push(`Pommes og ${choices.comboDrink}`);
  return lines;
}

// dishPrice(): pris pr. stk. = grundpris + 39 kr. for ekstra protein + 80 kr. for pommes og sodavand.
// Pick<DishChoices, ...> = funktionen behøver kun de to felter, ikke hele objektet.
// (betingelse ? 39 : 0) = læg 39 til, hvis valgt, ellers 0.
export function dishPrice(basePrice: number, choices: Pick<DishChoices, "extraProtein" | "comboDrink">) {
  return basePrice + (choices.extraProtein ? EXTRA_PROTEIN_PRICE : 0) + (choices.comboDrink ? COMBO_PRICE : 0);
}

// labHref(): bygger linket fra produktsiden til Durum Lab. Valgene sendes med i adressen, fx
// /durum-lab?protein=Kylling&fyld=Iceberg,Tomat,Cremefraiche&ekstra=1
// URLSearchParams er indbygget i browseren og laver "?navn=værdi&navn=værdi" og koder æøå rigtigt.
export function labHref(choices: DishChoices, quantity: number) {
  const params = new URLSearchParams();
  params.set("protein", choices.protein ?? ""); // tom tekst = uden protein
  // Grønt og saucer samles i én liste og sættes sammen med komma: "Iceberg,Tomat,Cremefraiche".
  params.set("fyld", [...choices.ingredients, ...choices.sauces].join(","));
  // De næste tre kommer kun med, hvis de er valgt, så adressen holdes kort.
  if (choices.extraProtein) params.set("ekstra", "1");
  if (choices.comboDrink) params.set("menu", choices.comboDrink);
  if (quantity > 1) params.set("antal", String(quantity));
  return `/durum-lab?${params}`;
}

// parseLabParams(): læser de samme parametre igen i Durum Lab (det modsatte af labHref).
// Ukendte værdier ignoreres (vi filtrerer mod de kendte lister), så en hjemmelavet adresse
// ikke kan tilføje noget mærkeligt. Antal holdes mellem 1 og 20.
export function parseLabParams(params: URLSearchParams) {
  // "Iceberg,Tomat" → ["Iceberg", "Tomat"]. Mangler fyld, bruges tom tekst.
  const fyld = (params.get("fyld") ?? "").split(",");
  const protein = params.get("protein");
  // hasParams: kom man fra produktsiden (med valg) eller direkte til /durum-lab (uden)?
  const hasParams = params.has("fyld");
  return {
    hasParams,
    // Protein: brug det, hvis det er et kendt protein. Tom tekst = uden protein (null). Ellers Kylling.
    protein: proteins.find((item) => item === protein) ?? (protein === "" ? null : "Kylling"),
    // Kun kendte grøntsager og saucer kommer igennem: vi går de kendte lister igennem
    // og beholder dem, der står i adressen. Alt andet i adressen ignoreres.
    ingredients: ingredients.filter((item) => fyld.includes(item)),
    sauces: sauces.filter((item) => fyld.includes(item)),
    extraProtein: params.get("ekstra") === "1",
    comboDrink: params.get("menu") || null,
    // Number(...) laver teksten til et tal; || 1 hvis det ikke er et tal.
    // Math.max(..., 1) = mindst 1. Math.min(..., 20) = højst 20.
    quantity: Math.min(Math.max(Number(params.get("antal")) || 1, 1), 20),
  };
}
