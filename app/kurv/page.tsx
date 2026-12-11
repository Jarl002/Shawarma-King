/*
 * 04 DIN BESTILLING – kurven, /kurv
 * Hvad: server-delen af kurv-siden. Den henter menuen (til billeder og "Passer godt til") og
 * giver den videre til klient-komponenten cart-view.tsx, som viser selve kurven.
 * Hvorfor delt i to: varerne ligger i browseren (useCart), men menuen kommer fra serveren.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCatalog } from "../menu/data";
import MenuErrorBoundary from "../menu/menu-error-boundary";
import menuStyles from "../menu/menu.module.css";
import CartView from "./cart-view";
import ResetButton from "./reset-button";
import styles from "./cart.module.css";

export const metadata: Metadata = { title: "Din bestilling | Shawarma King Aarhus" };

// Tilkøb under "Passer godt til" (04 Din bestilling i Figma). Id'erne svarer til rækker i Supabase.
const suggestionIds = ["falafel-snack", "stor-pommes"];

// CartPage: rammen. Topbaren (tilbage, titel, Nulstil) vises med det samme.
// Kurven selv står i Suspense, fordi den venter på menuen fra Supabase (billeder og forslag).
export default function CartPage() {
  return (
    <div className={menuStyles.screen}>
      <p className={menuStyles.menuNotice}>
        <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
      </p>
      <header className={styles.topbar}>
        <Link className={styles.back} href="/menu" aria-label="Tilbage til menuen">
          ←
        </Link>
        <h1>Din bestilling</h1>
        <ResetButton />
      </header>
      <main className={styles.content}>
        <MenuErrorBoundary title="Kurven kunne ikke hentes">
          <Suspense fallback={<div className={`${styles.card} ${menuStyles.skeleton}`} aria-busy="true" aria-label="Henter kurven" />}>
            <CartWithCatalog />
          </Suspense>
        </MenuErrorBoundary>
      </main>
    </div>
  );
}

// CartWithCatalog: henter menuen på serveren og giver billeder og forslag til CartView som props.
async function CartWithCatalog() {
  const catalog = await getCatalog();
  // Som i Figma: kun hovedretter har foto i kurven; tilbehør vises uden.
  // Trin: filter → kun hovedretter. map → par af [id, billede]. Object.fromEntries → gør parrene til et objekt.
  // Object.fromEntries laver et opslag { "durum-rulle": "/menu/durum-rulle.webp", ... }.
  const images = Object.fromEntries(catalog.filter(({ customizable }) => customizable).map(({ id, image }) => [id, image]));
  // Forslagene: for hvert id i suggestionIds findes produktet i menuen.
  // filter fjerner dem, der ikke blev fundet (undefined), fx hvis en ret er slettet i Supabase.
  const suggestions = suggestionIds
    .map((id) => catalog.find((product) => product.id === id))
    .filter((product) => product !== undefined);

  return <CartView images={images} suggestions={suggestions} />;
}
