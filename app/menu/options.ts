/*
 * VALGMULIGHEDER for retter med protein og fyld
 * Hvad: listerne over protein, grønt og saucer, og hvad der er valgt som standard.
 * Menuen selv (retter, priser, drikkevarer) kommer fra Supabase – se data.ts.
 * "as const" gør listerne til faste værdier, så TypeScript kan tjekke, at vi kun bruger rigtige navne.
 */

// Alt grønt, man kan vælge. Rækkefølgen her er også rækkefølgen i kurv-teksten.
export const ingredients = ["Iceberg", "Løg", "Tomat", "Rødkål", "Jalapeños"] as const;
// Alle saucer, man kan vælge.
export const sauces = ["Cremefraiche", "Dressing", "Chili", "Hvidløg"] as const;
// Det faste fyld fra restaurantens menu. Fravælges noget af det, skrives "uden …" i kurven.
// (typeof ingredients)[number] = "en af værdierne i ingredients", fx "Løg". Så kan man ikke stave forkert.
// readonly = listen må ikke ændres direkte; man laver en ny liste i stedet.
export const defaultIngredients: readonly (typeof ingredients)[number][] = ["Iceberg", "Løg", "Tomat", "Rødkål"];
// Standard-sauce: kun creme fraiche.
export const defaultSauces: readonly (typeof sauces)[number][] = ["Cremefraiche"];
// De fire proteiner, man kan vælge imellem (radioknapper: kun ét ad gangen).
export const proteins = ["Oksekød", "Lam", "Kylling", "Falafel"] as const;
