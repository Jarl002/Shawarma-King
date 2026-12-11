/*
 * 05 TIL KASSEN – /kasse
 * Hvad: server-delen. Tjekker først pausekontakten i Supabase; er der pause, vises travlt-skærmen,
 * ellers formularen (checkout-form.tsx).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import BusyNotice from "../menu/busy-notice";
import { isOrderingPaused } from "../menu/data";
import menuStyles from "../menu/menu.module.css";
import CheckoutForm from "./checkout-form";
import styles from "./checkout.module.css";

export const metadata: Metadata = { title: "Til kassen | Shawarma King Aarhus" };

// CheckoutPage: rammen med topbar (tilbage til kurven). Indholdet står i Suspense,
// fordi CheckoutOrBusy først skal spørge Supabase, om der er pause. fallback={null} = vis ingenting imens.
export default function CheckoutPage() {
  return (
    <div className={menuStyles.screen}>
      <p className={menuStyles.menuNotice}>
        <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
      </p>
      <header className={styles.topbar}>
        <Link className={styles.back} href="/kurv" aria-label="Tilbage til kurven">
          ←
        </Link>
        <h1>Til kassen</h1>
      </header>
      <main className={styles.content}>
        <Suspense fallback={null}>
          <CheckoutOrBusy />
        </Suspense>
      </main>
    </div>
  );
}

// 09 Travlt / Pause: ingen nye bestillinger, mens restauranten har sat bestilling på pause.
// await isOrderingPaused() venter på svaret fra Supabase: true → travlt-skærm, false → formularen.
async function CheckoutOrBusy() {
  if (await isOrderingPaused()) return <BusyNotice />;
  return <CheckoutForm />;
}
