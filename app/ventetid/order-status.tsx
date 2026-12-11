/*
 * VENTETIDEN (06) + NOTIFIKATIONEN (07)
 * Hvad: viser klar-tid, ordrenummer og tre trin, der følger uret, og viser efter 5 sekunder
 * en låseskærm med "Din bestilling er klar".
 * Sådan virker det:
 * - useEffect #1 starter et ur (setInterval), der opdaterer "now" hvert sekund. Funktionen der
 *   returneres, stopper uret igen, når man forlader siden (oprydning, så der ikke er hængende timere).
 * - useEffect #2 viser låseskærmen efter 5 sekunder (setTimeout).
 * - Hvilket trin man er på, regnes ud fra uret i stedet for at blive gemt som state.
 */
"use client";

import Link from "next/link";
// useCallback: husker en funktion. useEffect: kører kode EFTER siden er vist (fx start et ur).
import { useCallback, useEffect, useState } from "react";
import { useCart } from "../cart";
// LockScreen er notifikationen. clock() laver et tidspunkt om til "TT:MM".
import LockScreen, { clock } from "./lock-screen";
import styles from "./waiting.module.css";

// De tre trin på ventetiden (erstattede stjernerne fra prototypen, som testpersoner misforstod).
const steps = ["Bestilling modtaget", "Din mad laves nu", "Klar ved disken"];

export default function OrderStatus() {
  // order: bestillingen, der blev gemt i kassen med placeOrder(). null hvis der ikke er nogen.
  const { order } = useCart();
  // Klokken lige nu i millisekunder.
  // null indtil browseren har startet uret – så server og browser viser det samme første gang.
  const [now, setNow] = useState<number | null>(null);
  // Skal låseskærmen vises? Starter som nej.
  const [showLock, setShowLock] = useState(false);
  // closeLock: lukker låseskærmen. Sendes til LockScreen som onClose.
  // useCallback: samme funktion hver gang, så LockScreens useEffect ikke starter forfra ved hver render.
  // [] = afhænger ikke af noget, så den laves kun én gang.
  const closeLock = useCallback(() => setShowLock(false), []);

  // useEffect #1: uret.
  // update() gemmer klokken nu. Den kaldes med det samme og derefter hvert sekund (1000 ms) af setInterval.
  // return () => clearInterval(...) er oprydningen: når siden lukkes, stoppes uret.
  // [] til sidst = kør kun én gang, når siden vises.
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // useEffect #2: notifikationen.
  // Som i Figma-prototypen: notifikationen kommer efter 5 sekunder, så flowet kan vises uden at
  // vente et kvarter. Et bevidst kompromis – en rigtig app ville sende den ved klar-tidspunktet.
  // setTimeout kører koden ÉN gang efter 5000 ms. [order] = kør igen, hvis bestillingen skifter.
  useEffect(() => {
    if (!order) return; // ingen bestilling → ingen notifikation
    const timer = window.setTimeout(() => setShowLock(true), 5000);
    return () => window.clearTimeout(timer);
  }, [order]);

  // Tom tilstand: ingen bestilling (fx hvis man genindlæser siden) → kort tilbage til menuen.
  if (!order) {
    return (
      <main className={styles.content}>
        <Link className={styles.emptyCard} href="/menu">
          <strong>Ingen aktiv bestilling</strong>
          <span>Tryk her for at vælge mad fra menuen</span>
        </Link>
      </main>
    );
  }

  // Trinene følger uret: "modtaget" med det samme, "laves nu" efter et minut, "klar" ved klar-tiden.
  // 0, 1 eller 2 = indekset i steps. Læses som:
  // uret ikke startet? → 0. Er klar-tiden nået? → 2. Er der gået 1 minut siden bestilling? → 1. Ellers 0.
  const current = now === null ? 0 : now >= order.readyAt ? 2 : now - order.placedAt >= 60_000 ? 1 : 0;
  // pickup: true ved afhentning. Bruges til at vælge tekst nedenfor.
  const pickup = order.method === "Afhentning";

  return (
    <main className={styles.content}>
      {/* Overskrift kun til skærmlæsere (visuallyHidden), så siden har en h1. */}
      <h1 className={styles.visuallyHidden}>Din bestilling er modtaget</h1>
      {/* Kortet øverst: klar-tid og ordrenummer fra bestillingen. */}
      <div className={styles.card}>
        <div>
          <span>Klar ca.</span>
          <strong className={styles.time}>{clock(order.readyAt)}</strong>
        </div>
        <div className={styles.number}>
          <span>Ordrenummer</span>
          <strong>#{order.number}</strong>
        </div>
        <p>{pickup ? "Afhentning · Immervad 1E" : "Levering til den valgte adresse"}</p>
      </div>

      <p className={styles.lead}>Vi giver besked, når din mad er klar.</p>

      <h2 className={styles.stepsTitle}>Sådan laver vi din mad</h2>
      {/* aria-live: skærmlæsere får besked, når et nyt trin starter. data-state styrer farverne i CSS.
          For hvert trin: før det aktuelle = "done", det aktuelle = "current", efter = "todo".
          aria-current="step" markerer det aktuelle trin for skærmlæsere. */}
      <ol className={styles.steps} aria-live="polite">
        {steps.map((step, index) => (
          <li key={step} data-state={index < current ? "done" : index === current ? "current" : "todo"} aria-current={index === current ? "step" : undefined}>
            {step}
          </li>
        ))}
      </ol>

      <p className={styles.note}>Tiden er et estimat. Vi giver besked, når maden er klar.</p>

      {/* Låseskærmen vises, når showLock er true (efter 5 sek.) og uret kører.
          "hent inden" = klar-tid + 20 minutter */}
      {showLock && now !== null && (
        <LockScreen now={now} orderNumber={order.number} pickupBy={clock(order.readyAt + 20 * 60_000)} onClose={closeLock} />
      )}
    </main>
  );
}
