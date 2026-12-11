/*
 * KURVEN – appens fælles hukommelse (state)
 * Hvad: holder styr på varer i kurven, bestik, besked til køkkenet og den afgivne bestilling.
 * Hvor i flowet: bruges af menu, produktside, Durum Lab, kurv, kasse, ventetid og "Din mad er klar".
 * Sådan virker det (React Context):
 *   1. useCartState() er en custom hook med al logikken (useState + funktioner).
 *   2. CartProvider lægger resultatet i en Context. Den står i app/layout.tsx rundt om alle sider.
 *   3. useCart() kan kaldes fra en hvilken som helst klient-komponent for at læse/ændre kurven.
 * Vigtigt at vide: kurven ligger kun i browserens hukommelse. Genindlæser man siden, er den tom.
 * Det er et bevidst valg: bestillingen er simuleret, og vi gemmer ingen persondata.
 */

// "use client": kurven bruger useState og Context, og det findes kun i browseren.
"use client";

// createContext: laver en "kanal", som data kan sendes igennem til alle komponenter under den.
// useContext: læser fra kanalen. useState: husker en værdi, der kan ændre sig.
// ReactNode: TypeScript-typen for "alt, React kan vise" (bruges til children).
import { createContext, useContext, useState, type ReactNode } from "react";

// TYPE: beskriver, hvordan én linje i kurven ser ud. TypeScript brokker sig,
// hvis man prøver at lægge noget i kurven, der mangler et felt eller har en forkert type.
// Fx "2 × Durum rulle, Kylling, uden løg" til 110 kr. stykket.
export type CartItem = {
  productId: string; // id fra Supabase, fx "durum-rulle"
  name: string; // navnet, der vises, fx "Durum rulle"
  choices: string[]; // teksten for valgene, bygges i app/menu/choices.ts
  unitPrice: number; // pris pr. stk. i hele kroner, inkl. tilvalg
  quantity: number; // antal
};

// TYPE: den afgivne bestilling. Gemmes som en kopi, når man trykker "Bestil" i kassen.
export type Order = {
  number: number; // tilfældigt ordrenummer 100–999
  placedAt: number; // tidspunkt i millisekunder (Date.now())
  readyAt: number; // forventet klar-tidspunkt
  method: "Afhentning" | "Levering"; // kan KUN være en af de to tekster
  items: CartItem[]; // [] betyder "en liste af"
  totalInOre: number; // i øre, så gebyret 10,35 kr. kan regnes præcist
  cutlery: boolean; // true/false: bestik ja eller nej
  note: string; // besked til køkkenet
};

// itemKey(): laver en unik tekst-nøgle for en kurvlinje.
// JSON.stringify laver listen [id, valg, pris] om til én tekst, fx '["durum-rulle",["Kylling"],110]'.
// Samme ret + samme valg + samme pris = samme nøgle = samme linje.
// Derfor bliver to ens durummer til "2 ×" i stedet for to linjer.
export function itemKey(item: CartItem) {
  return JSON.stringify([item.productId, item.choices, item.unitPrice]);
}

// useCartState(): en custom hook (en funktion, der starter med "use" og bruger andre hooks).
// Al kurvens data og alle funktioner, der ændrer den, samles her.
function useCartState() {
  // Fire stykker state. Hver linje giver [værdien, en funktion der ændrer den].
  // <CartItem[]> fortæller TypeScript, hvad der må ligge i den. Startværdien står i ().
  const [items, setItems] = useState<CartItem[]>([]); // varerne, starter tom
  const [order, setOrder] = useState<Order | null>(null); // bestillingen, null = ingen endnu
  const [cutlery, setCutlery] = useState(false); // bestik, starter som nej
  const [note, setNote] = useState(""); // besked, starter tom

  // addItem(): læg en vare i kurven. Findes en identisk linje, lægges antallet til i stedet.
  // Vi laver altid et NYT array (immutability), ellers opdager React ikke ændringen.
  function addItem(item: CartItem) {
    // setItems((current) => ...) får den nuværende liste og returnerer den nye.
    setItems((current) => {
      // find(): leder efter en linje i kurven med samme nøgle som den nye vare.
      const existing = current.find((line) => itemKey(line) === itemKey(item));
      // Ingen ens linje: ny liste = alle de gamle (...current) + den nye vare til sidst.
      if (!existing) return [...current, item];

      // Der er en ens linje: map() går alle linjer igennem og laver en ny liste.
      // Den ens linje kopieres ({ ...line }) med det nye antal; alle andre beholdes som de er.
      return current.map((line) => line === existing
        ? { ...line, quantity: line.quantity + item.quantity }
        : line);
    });
  }

  // changeQuantity(): + / − i kurven. key = hvilken linje, delta = +1 eller -1.
  // Først map(): find linjen og ret dens antal. Derefter filter(): behold kun linjer med antal over 0,
  // så en linje forsvinder, når man trykker − på den sidste.
  function changeQuantity(key: string, delta: number) {
    setItems((current) => current
      .map((line) => itemKey(line) === key
        ? { ...line, quantity: line.quantity + delta }
        : line)
      .filter((line) => line.quantity > 0));
  }

  // placeOrder(): kaldes af "Bestil" i kassen (checkout-form.tsx).
  // Gemmer et øjebliksbillede af kurven som en bestilling og tømmer kurven.
  // Kopien betyder, at senere ændringer i kurven ikke ændrer den afgivne bestilling.
  function placeOrder(method: Order["method"], minutes: number, totalInOre: number) {
    setOrder({
      // Math.random() giver 0–0,999... → × 900 → 0–899,9 → floor runder ned → + 100 = 100–999.
      number: Math.floor(Math.random() * 900) + 100,
      placedAt: Date.now(), // Date.now() = nu i millisekunder
      readyAt: Date.now() + minutes * 60_000, // minutter → millisekunder
      method,
      totalInOre,
      // Kopi af hver vare og dens valg-liste, så bestillingen ikke deler data med kurven.
      items: items.map((item) => ({ ...item, choices: [...item.choices] })),
      cutlery,
      note,
    });
    clearCart();
  }

  // clearCart(): nulstiller kurven til startværdierne. Bruges efter "Bestil" og af "Nulstil"-knappen.
  function clearCart() {
    setItems([]);
    setCutlery(false);
    setNote("");
  }

  // Afledte værdier: regnes ud på hver render i stedet for at blive gemt som ekstra state.
  // reduce() starter på 0 og lægger noget til for hver vare:
  // count = antal varer i alt, total = pris × antal for hver linje lagt sammen (i kr.).
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  // Alt, komponenterne må bruge, returneres i ét objekt.
  return { items, count, total, addItem, changeQuantity, clearCart, order, placeOrder, cutlery, setCutlery, note, setNote };
}

// Selve Context'en ("kanalen"). Startværdien er null, indtil CartProvider giver den en kurv.
// ReturnType<typeof useCartState> = "samme type som det, useCartState returnerer", så vi slipper for at skrive den igen.
const CartContext = createContext<ReturnType<typeof useCartState> | null>(null);

// CartProvider: står i app/layout.tsx rundt om alle sider.
// Den kalder useCartState() ÉN gang og sender kurven ned til alle sider via Provider.
// children = alt det, der står inde i <CartProvider>...</CartProvider> (dvs. hele appen).
export function CartProvider({ children }: { children: ReactNode }) {
  const cart = useCartState();
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

// useCart(): det, komponenterne kalder for at få kurven.
// Bruges i komponenterne: const { items, addItem } = useCart();
// Er der ingen CartProvider over komponenten, kastes en tydelig fejl i stedet for en mærkelig en senere.
export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart kræver CartProvider.");
  return cart;
}
