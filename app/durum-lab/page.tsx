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

// Durum Lab (optimised): build the durum in 3D, then put it in the same cart as the product page.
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

async function Lab() {
  const catalog = await getCatalog();
  const durum = catalog.find(({ id }) => id === "durum-rulle");
  if (!durum) {
    return (
      <p style={{ padding: 20 }}>
        Durum rulle findes ikke i menuen lige nu. <Link href="/menu">Til menuen</Link>
      </p>
    );
  }
  const drinks = catalog.filter(({ category }) => category === "Drikkevarer").map(({ name }) => name);
  return <Configurator product={{ id: durum.id, name: durum.name, price: durum.price }} drinks={drinks} />;
}
