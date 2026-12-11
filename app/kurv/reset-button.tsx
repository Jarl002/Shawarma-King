/*
 * "NULSTIL" i kurvens topbar
 * Hvorfor en egen lille klient-komponent: topbaren er server-kode, men knappen skal bruge kurven.
 * Knappen er slået fra, når der ikke er noget at nulstille.
 */
"use client";

import { useCart } from "../cart";
import styles from "./cart.module.css";

export default function ResetButton() {
  const { items, cutlery, note, clearCart } = useCart();
  // empty: true når der ingen varer er OG intet bestik OG ingen besked (&& = og, ! = ikke).
  const empty = items.length === 0 && !cutlery && !note;

  // onClick={clearCart}: tryk → tøm kurven (cart.tsx). disabled={empty}: knappen kan ikke trykkes, når der intet er.

  return (
    <button className={styles.reset} type="button" onClick={clearCart} disabled={empty}>
      Nulstil
    </button>
  );
}
