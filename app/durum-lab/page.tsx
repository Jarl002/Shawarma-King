import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCatalog } from "../menu/data";
import MenuErrorBoundary from "../menu/menu-error-boundary";
import menuStyles from "../menu/menu.module.css";
import Configurator from "./configurator";

export const metadata: Metadata = {
  title: "Durum Lab · Shawarma King Aarhus",
};

/*
 * DURUM LAB – /durum-lab (OPTIMERING efter afleveringen, ligger kun på optimised-branchen)
 * Hvad: 3D-konfiguratoren, hvor man bygger sin durum og lægger den i den SAMME kurv som produktsiden.
 * Oprindelse: Mikkels "Kebab Lab", flyttet ind i appen og koblet på kurven.
 * Sådan virker det:
 * - Denne server-komponent henter durummens pris fra Supabase (så prisen ikke kan snydes via adressen)
 *   og listen over sodavand, og giver dem til configurator.js som props.
 * - <Suspense> er nødvendig, fordi configurator.js læser adressens parametre (useSearchParams).
 */
export default function DurumLabPage() {
  return (
    <div className={menuStyles.screen}>
      <p className={menuStyles.menuNotice}>
        <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
      </p>
      <MenuErrorBoundary title="Durum Lab kunne ikke åbnes">
        <Suspense fallback={<div className={menuStyles.skeleton} style={{ height: 320 }} aria-busy="true" aria-label="Henter Durum Lab" />}>
          <Lab />
        </Suspense>
      </MenuErrorBoundary>
    </div>
  );
}

// Lab: henter menuen på serveren og finder durummen.
async function Lab() {
  const catalog = await getCatalog();
  const durum = catalog.find(({ id }) => id === "durum-rulle");
  // Findes durummen ikke i Supabase (fx slettet), vises en besked i stedet for et crash.
  if (!durum) {
    return (
      <p style={{ padding: 20 }}>
        Durum rulle findes ikke i menuen lige nu. <Link href="/menu">Til menuen</Link>
      </p>
    );
  }
  // Kun navnene på sodavandene, fx ["Coca-Cola", "Fanta"]. Bruges til at tjekke "menu=" fra adressen.
  const drinks = catalog.filter(({ category }) => category === "Drikkevarer").map(({ name }) => name);
  // Kun id, navn og pris sendes med til browseren – ikke hele produktet.
  return <Configurator product={{ id: durum.id, name: durum.name, price: durum.price }} drinks={drinks} />;
}
