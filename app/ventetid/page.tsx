/*
 * 06 VENTETID – /ventetid
 * Hvad: rammen om siden. Selve indholdet (ordrenummer, trin, låseskærm) er i order-status.tsx,
 * fordi det læser bestillingen fra kurven og opdaterer sig hvert sekund.
 */
import type { Metadata } from "next";
import Link from "next/link";
import menuStyles from "../menu/menu.module.css";
import OrderStatus from "./order-status";

export const metadata: Metadata = { title: "Ventetid | Shawarma King Aarhus" };

// WaitingPage: server-komponent med studienote og logo. Alt, der ændrer sig, er i <OrderStatus /> (klient).
export default function WaitingPage() {
  return (
    <div className={menuStyles.screen}>
      <p className={menuStyles.menuNotice}>
        <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
      </p>
      <header>
        <Link className={menuStyles.menuBrand} href="/">Shawarma King</Link>
      </header>
      <OrderStatus />
    </div>
  );
}
