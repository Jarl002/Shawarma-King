/*
 * FORMULAREN PÅ PRODUKTSIDEN (02 Vælg din mad)
 * Hvad: protein, fyld, ekstra protein, pommes og sodavand, antal og "Tilføj".
 * Hvorfor en klient-komponent: hvert tryk ændrer state (useState), og "Tilføj" skriver i kurven.
 * Sådan virker det:
 * - Hvert valg er sin egen useState. Ud fra dem bygges objektet "dish".
 * - Pris og kurv-tekst regnes ud af de fælles funktioner i ../choices.ts (samme som Durum Lab).
 * - Formularen bruger rigtige <input type="radio"> og "checkbox" inde i <label>, så den virker med
 *   tastatur og skærmlæser uden ekstra kode. Pillerne er bare styling oven på de rigtige felter.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "../../cart";
import { describeChoices, dishPrice, labHref, type DishChoices } from "../choices";
import type { Product } from "../data";
import { defaultIngredients, defaultSauces, ingredients, proteins, sauces } from "../options";
import styles from "./product.module.css";

// Får retten (product) og listen af drikkevarer (drinks) som props fra page.tsx.
export default function ProductForm({ product, drinks }: { product: Product; drinks: Product[] }) {
  // router: bruges til at gå tilbage til /menu efter "Tilføj".
  const router = useRouter();
  // addItem: funktionen fra kurven, der lægger en vare i den.
  const { addItem } = useCart();
  // Ét stykke state pr. valg. Standard: kylling og restaurantens faste fyld.
  // <(typeof proteins)[number]> = må kun være et af de fire proteiner fra options.ts.
  const [protein, setProtein] = useState<(typeof proteins)[number]>("Kylling");
  const [selectedIngredients, setSelectedIngredients] = useState<readonly (typeof ingredients)[number][]>(defaultIngredients);
  const [selectedSauces, setSelectedSauces] = useState<readonly (typeof sauces)[number][]>(defaultSauces);
  const [extraProtein, setExtraProtein] = useState(false); // ekstra protein: fra
  const [quantity, setQuantity] = useState(1); // antal: 1
  const [withCombo, setWithCombo] = useState(false); // pommes og sodavand: fra
  // Valgt sodavand: starter på den første. drinks[0]?.id = id'et på første drik, hvis der er nogen.
  const [drinkId, setDrinkId] = useState(drinks[0]?.id);
  // Find hele drikkevare-objektet ud fra det valgte id (vi skal bruge navnet).
  const selectedDrink = drinks.find((drink) => drink.id === drinkId);
  // Alle valg samlet ét sted – bruges til pris, kurv-tekst og linket til Durum Lab.
  // comboDrink: kun et navn, hvis kontakten er slået til OG der er valgt en drik; ellers null.
  const dish: DishChoices = {
    protein,
    ingredients: selectedIngredients,
    sauces: selectedSauces,
    extraProtein,
    comboDrink: withCombo && selectedDrink ? selectedDrink.name : null,
  };
  // Pris pr. stk. med tilvalg (choices.ts). Regnes ud igen ved hvert tryk, så knappen altid viser rigtig pris.
  const unitPrice = dishPrice(product.price, dish);

  // addToCart(): "Tilføj" – læg retten i kurven og gå tilbage til menuen.
  // Retter uden fyld (fx drikkevarer) får kun tilvalgene som tekst.
  function addToCart() {
    // product.customizable ? (hele beskrivelsen) : (kun tilvalg)
    const choices = product.customizable
      ? describeChoices(dish)
      : [
        ...(extraProtein ? ["Ekstra protein"] : []),
        ...(dish.comboDrink ? [`Pommes og ${dish.comboDrink}`] : []),
      ];

    // Læg i kurven (cart.tsx) og skift side til menuen.
    addItem({ productId: product.id, name: product.name, choices, unitPrice, quantity });
    router.push("/menu");
  }

  // Rækkefølgen på fyld-pillerne, som i Figma: det faste fyld først (med Creme fraiche ind imellem),
  // derefter ekstra grønt og saucer, man kan tilvælge.
  // Hver pille bliver et objekt { item: navnet, kind: "ingredient" eller "sauce" }, så vi ved,
  // hvilken liste den hører til, når man trykker på den.
  // slice(0, 3) = de første tre, slice(3) = resten. "as const" holder typen præcis.
  const fillings = [
    ...ingredients.filter((item) => defaultIngredients.includes(item)).slice(0, 3).map((item) => ({ item, kind: "ingredient" as const })),
    { item: "Cremefraiche" as const, kind: "sauce" as const },
    ...ingredients.filter((item) => defaultIngredients.includes(item)).slice(3).map((item) => ({ item, kind: "ingredient" as const })),
    ...ingredients.filter((item) => !defaultIngredients.includes(item)).map((item) => ({ item, kind: "ingredient" as const })),
    ...sauces.filter((item) => item !== "Cremefraiche").map((item) => ({ item, kind: "sauce" as const })),
  ];

  // toggleFilling(): slå et fyld til/fra. Findes det i listen, fjernes det (filter), ellers tilføjes det.
  // kind afgør, om det er grønt-listen eller sauce-listen, der skal ændres.
  // "item as ..." fortæller TypeScript, hvilken type værdien har.
  function toggleFilling(item: string, kind: "ingredient" | "sauce") {
    if (kind === "ingredient") {
      const value = item as (typeof ingredients)[number];
      setSelectedIngredients((current) => current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]);
    } else {
      const value = item as (typeof sauces)[number];
      setSelectedSauces((current) => current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]);
    }
  }

  return (
    // preventDefault: stop browserens normale formular-afsendelse (genindlæsning) og kør vores egen kode
    <form className={styles.form} onSubmit={(event) => { event.preventDefault(); addToCart(); }}>
      <div className={styles.titleRow}>
        <h1>{product.name}</h1>
        <p className={styles.price}>{product.price} kr.</p>
      </div>
      {/* Det valgte protein under titlen. aria-live="polite" læser det op, når det skifter. */}
      {product.customizable && <p className={styles.summary} aria-live="polite">{protein}</p>}

      {/* Alt herunder vises kun for retter med fyld (customizable = true i Supabase). */}
      {product.customizable && (
        <>
          {/* Protein: radioknapper (kun ét kan vælges, fordi de har samme name="protein").
              fieldset + legend: grupperer radioknapperne, så skærmlæsere siger "Protein" før valgene.
              checked: valgt, hvis det er det protein, der ligger i state. onChange: gem det nye valg. */}
          <fieldset className={styles.group}>
            <legend>Protein</legend>
            <div className={styles.pills}>
              {proteins.map((item) => (
                <label key={item} className={styles.pill}>
                  <input type="radio" name="protein" checked={protein === item} onChange={() => setProtein(item)} />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Fyld: checkbokse. ✓ vises kun på det valgte; fravalg bliver til "uden …" i kurven */}
          <fieldset className={styles.group}>
            <legend>
              Fyld <span className={styles.hint}>Tryk for at fravælge</span>
            </legend>
            <div className={styles.fillings}>
              {fillings.map(({ item, kind }) => {
                // checked: er denne pille valgt? Slås op i den rigtige liste (grønt eller sauce).
                const checked = kind === "ingredient"
                  ? selectedIngredients.includes(item as (typeof ingredients)[number])
                  : selectedSauces.includes(item as (typeof sauces)[number]);
                return (
                  <label key={item} className={styles.filling}>
                    <input type="checkbox" checked={checked} onChange={() => toggleFilling(item, kind)} />
                    {/* ✓ kun når valgt. "Cremefraiche" vises som "Creme fraiche" på skærmen. */}
                    <span>{checked && <span className={styles.check} aria-hidden="true">✓</span>}{item === "Cremefraiche" ? "Creme fraiche" : item}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* OPTIMERING: knappen til Durum Lab (kun på durum). Valgene sendes med i adressen, se labHref i choices.ts */}
          {product.id === "durum-rulle" && (
            <Link className={styles.labLink} href={labHref(dish, quantity)}>
              <span>
                <strong>Byg din durum i 3D</strong>
                <span>Se fyldet tage form i Durum Lab</span>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          )}

          {/* Ekstra protein: til/fra-knap. onClick vender værdien (!extraProtein = det modsatte).
              aria-pressed: en til/fra-knap, som skærmlæsere kan aflæse som "trykket ned" */}
          <button type="button" className={styles.extra} aria-pressed={extraProtein} onClick={() => setExtraProtein(!extraProtein)}>
            <span>Ekstra protein</span>
            <span className={styles.extraPrice}>+39 kr.</span>
          </button>

          {/* Pommes og sodavand: kontakt, der vender withCombo.
              role="switch" + aria-checked: opfører sig som en kontakt (tænd/sluk) for skærmlæsere */}
          <button type="button" role="switch" aria-checked={withCombo} className={styles.combo} onClick={() => setWithCombo(!withCombo)}>
            <span className={styles.comboImages} aria-hidden="true">
              <Image src="/menu/combo-pommes.webp" alt="" width={64} height={64} />
              <Image src="/menu/combo-cola.webp" alt="" width={40} height={64} />
            </span>
            <span className={styles.comboText}>
              <strong>Med pommes og sodavand</strong>
              <span>+80 kr.</span>
            </span>
            {/* Den grafiske kontakt (laves i CSS). */}
            <span className={styles.switch} aria-hidden="true" />
          </button>

          {/* Valg af sodavand vises kun, når kontakten er slået til (03 Tilbehør er lagt ind her) */}
          {withCombo && drinks.length > 0 && (
            <fieldset className={styles.group}>
              <legend>Vælg sodavand</legend>
              <div className={styles.pills}>
                {drinks.map((drink) => (
                  <label key={drink.id} className={styles.pill}>
                    <input type="radio" name="drink" checked={drinkId === drink.id} onChange={() => setDrinkId(drink.id)} />
                    <span>{drink.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}

      {/* Klæbrig bund (position: sticky i CSS): antal og "Tilføj" med pris, der opdateres live */}
      <div className={styles.actions}>
        {/* Antal: − er slået fra (disabled) ved 1, så man ikke kan gå under 1.
            <output> er HTML-elementet for et resultat, der ændrer sig. */}
        <div className={styles.quantity} aria-label="Antal" role="group">
          <button type="button" aria-label="Fjern én" disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)}>−</button>
          <output>{quantity}</output>
          <button type="button" aria-label="Tilføj én" onClick={() => setQuantity(quantity + 1)}>+</button>
        </div>
        {/* type="submit": sender formularen → onSubmit øverst → addToCart(). Prisen = stykpris × antal. */}
        <button type="submit" className={styles.add}>
          Tilføj <span aria-live="polite">{unitPrice * quantity} kr.</span>
        </button>
      </div>
    </form>
  );
}
