/*
 * 08 DIN MAD ER KLAR – slutningen på rejsen
 * Hvad: den animerede kok, "Din mad er klar.", det gule ordrekort og "Find vej".
 * Designvalg (peak-end): slutningen er flowets "store øjeblik". Ordrenummeret står stort og tydeligt,
 * så effekten aldrig skjuler den information, kunden skal bruge ved disken.
 * Tom tilstand: åbner man siden uden en bestilling, vises et kort tilbage til menuen.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "../cart";
// Genbruger clock() fra låseskærmen, så tiderne formateres ens overalt.
import { clock } from "../ventetid/lock-screen";
import styles from "./ready.module.css";

// Notice: den lille "Studieprojekt"-linje. En lille komponent, fordi den bruges to steder nedenfor.
function Notice() {
  return (
    <p className={styles.notice}>
      <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
    </p>
  );
}

export default function ReadyOrder() {
  // Bestillingen fra kurven (gemt i kassen).
  const { order } = useCart();

  // Tom tilstand: ingen bestilling → kort tilbage til menuen. return stopper resten.
  if (!order) {
    return (
      <div className={styles.screen}>
        <Notice />
        <main className={styles.content}>
          <Link className={styles.emptyCard} href="/menu">
            <strong>Ingen aktiv bestilling</strong>
            <span>Tryk her for at vælge mad fra menuen</span>
          </Link>
        </main>
      </div>
    );
  }

  const pickup = order.method === "Afhentning";
  // Samme "hent inden"-tid som i notifikationen: klar-tid + 20 minutter.
  // 20 * 60_000 = 20 minutter i millisekunder.
  const pickupBy = clock(order.readyAt + 20 * 60_000);

  return (
    <div className={styles.screen}>
      <Notice />
      <main className={styles.content}>
        <Link className={styles.brand} href="/">Shawarma King</Link>
        {/* GIF'en spiller én gang og stopper (ingen uendelig løkke – et fund fra brugertesten).
            unoptimized: next/image må ikke lave GIF'en om til et stillbillede.
            alt beskriver billedet, fordi det her bærer mening (ikke kun pynt). */}
        <Image
          className={styles.animation}
          src="/bestilling-kebab-40-transparent.gif"
          alt="Kokken serverer din mad"
          width={310}
          height={315}
          unoptimized
        />
        <h1>Din mad er klar.</h1>
        <p className={styles.lead}>Nyd den, mens den er varm.</p>
        {/* Det gule ordrekort. Teksterne skifter efter afhentning/levering (pickup ? A : B). */}
        <div className={styles.ticket}>
          <span>{pickup ? "Vis nummeret ved disken" : "Dit ordrenummer"}</span>
          <strong>#{order.number}</strong>
          <span>{pickup ? `Immervad 1E · hent inden ${pickupBy}` : "Levering til den valgte adresse"}</span>
        </div>
        <p className={styles.thanks}>Tak fordi du valgte Shawarma King. Vi ses igen.</p>
        {/* Kun ved afhentning: link til Google Maps.
            Åbner Google Maps i en ny fane. rel="noreferrer" er god praksis ved target="_blank" */}
        {pickup && (
          <a
            className={styles.route}
            href="https://www.google.com/maps/search/?api=1&query=Immervad+1E+Aarhus"
            target="_blank"
            rel="noreferrer"
          >
            Find vej til Immervad 1E
          </a>
        )}
      </main>
    </div>
  );
}
