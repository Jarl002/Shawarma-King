/*
 * 01 MENU – siden /menu
 * Hvad: viser menuen fra Supabase, eller travlt-skærmen hvis restauranten har sat bestilling på pause.
 * Sådan virker det:
 * - Dette er en SERVER-komponent (ingen "use client"). Den kan hente data direkte med await.
 * - Siden er delt op i små async-komponenter (MenuOrBusy, MenuList), som hver står i <Suspense>.
 *   Så kan Next.js sende sidens skal med det samme og "streame" indholdet ind, når data er klar.
 *   Imens vises MenuSkeleton (grå kort), så brugeren ser, at noget er på vej.
 * - MenuErrorBoundary fanger fejl fra Supabase og viser "Prøv igen" i stedet for en hvid side.
 * - Filtrene og "Se bestilling" kræver klik og kurv, så de ligger i klient-komponenten menu-products.tsx.
 */

// Metadata: TypeScript-typen for sidens <title> m.m.
import type { Metadata } from "next";
// Image: Next.js' billedkomponent, der laver mindre og hurtigere billeder automatisk.
import Image from "next/image";
// Link: skifter side uden at genindlæse.
import Link from "next/link";
// Suspense: viser en "fallback" (fx grå kort), mens noget indeni venter på data.
import { Suspense } from "react";
// Vores egne filer:
import BusyNotice from "./busy-notice"; // travlt-skærmen
import { getCatalog, isOrderingPaused } from "./data"; // henter fra Supabase
import MenuErrorBoundary from "./menu-error-boundary"; // fanger fejl
import MenuProducts from "./menu-products"; // listen med filtre (klient)
import styles from "./menu.module.css";

// metadata: Next.js læser denne og sætter den som sidens titel i browserfanen.
export const metadata: Metadata = {
  title: "Menu | Shawarma King Aarhus",
};

// MenuPage: selve siden. Next.js viser den, når man går til /menu (fordi filen hedder page.tsx i mappen menu).
// Den er ikke async, så headeren kan vises med det samme. Data hentes længere nede, inde i Suspense.
export default function MenuPage() {
  return (
    <div className={styles.screen}>
      <header>
        {/* Kravet fra opgaven: tydeligt at det er et studieprojekt */}
        <p className={styles.menuNotice}>
          <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
        </p>
        <Link className={styles.menuBrand} href="/">Shawarma King</Link>
      </header>

      <main className={styles.content}>
        {/* Mens MenuOrBusy henter data, vises MenuSkeleton. Når data er klar, skiftes der automatisk. */}
        <Suspense fallback={<MenuSkeleton />}>
          <MenuOrBusy />
        </Suspense>
      </main>
    </div>
  );
}

// MenuOrBusy: async-komponent, der først spørger, om restauranten er på pause.
// 09 Travlt / Pause: er bestilling sat på pause i Supabase, vises travlt-skærmen i stedet for menuen.
// "return" stopper funktionen, så resten (menuen) ikke vises.
async function MenuOrBusy() {
  if (await isOrderingPaused()) return <BusyNotice />;

  // <>...</> er et "fragment": samler flere elementer uden at lave en ekstra <div>.
  return (
    <>
      {/* next/image laver automatisk mindre WebP-versioner; sizes fortæller hvor bredt billedet vises.
          alt="" fordi billedet er pynt; skærmlæsere springer det over. */}
      <Image
        src="/menu-hero.png"
        alt=""
        width={700}
        height={260}
        sizes="(max-width: 460px) calc(100vw - 40px), 420px"
        className={styles.hero}
      />
      <h1 className={styles.title}>Smagen af Mellemøsten<br /> midt i Aarhus</h1>
      <p className={styles.status}>Åben · klar til afhentning om ca. 15 min</p>
      {/* Fejltilstand + loading-tilstand rundt om selve listen:
          MenuErrorBoundary fanger, hvis getCatalog kaster en fejl. Suspense viser grå kort imens. */}
      <MenuErrorBoundary title="Menuen kunne ikke hentes">
        <Suspense fallback={<MenuSkeleton />}>
          <MenuList />
        </Suspense>
      </MenuErrorBoundary>
    </>
  );
}

// MenuList: henter menuen på serveren og giver den videre til klient-komponenten som en prop.
// catalog={catalog} = send listen med ned til MenuProducts, som viser den og har filtrene.
async function MenuList() {
  const catalog = await getCatalog();
  return <MenuProducts catalog={catalog} />;
}

// MenuSkeleton: loading-tilstand. Tre grå kort med samme form som de rigtige.
// [0, 1, 2].map(...) laver tre <li> ud fra en liste med tre tal. key skal være unik i en liste.
// aria-busy fortæller skærmlæsere, at der hentes.
function MenuSkeleton() {
  return (
    <ul className={styles.products} aria-busy="true" aria-label="Henter menuen">
      {[0, 1, 2].map((item) => (
        <li key={item} className={`${styles.card} ${styles.skeleton}`} />
      ))}
    </ul>
  );
}
