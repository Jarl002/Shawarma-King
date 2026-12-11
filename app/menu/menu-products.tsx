/*
 * MENULISTEN med filtre – den interaktive del af /menu
 * Hvad: filterknapperne ("Mest bestilt", "Durum" …), retterne og knappen "Se bestilling".
 * Hvorfor en KLIENT-komponent ("use client"): den har klik (useState) og læser kurven (useCart),
 * og det kan kun ske i browseren. Data får den som prop fra server-komponenten i page.tsx.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
// "import type": henter kun TypeScript-typen, ikke kode. Product beskriver én ret fra Supabase.
import type { Product } from "./data";
import { useCart } from "../cart";
import styles from "./menu.module.css";

// Komponenten får menuen (catalog) som prop fra MenuList i page.tsx.
// { catalog }: { catalog: Product[] } = "jeg forventer en prop, der hedder catalog og er en liste af Product".
export default function MenuProducts({ catalog }: { catalog: Product[] }) {
  // Filtrene: de tre første er som i Figma (01 Menu). Resten er kategorierne fra databasen
  // (new Set fjerner dubletter), og "Alle" står sidst. Rækken kan swipes sidelæns.
  // Trin for trin: catalog.map(...) tager kategorien fra hver ret → filter fjerner Durum og Kebabmix
  // (de står allerede forrest) → new Set fjerner dubletter → ... spreder dem ud i listen.
  const filters = ["Mest bestilt", "Durum", "Kebabmix", ...new Set(catalog.map(({ category }) => category).filter((category) => category !== "Durum" && category !== "Kebabmix")), "Alle"];
  // Det valgte filter. Starter på "Mest bestilt". setFilter skifter det, når man trykker.
  const [filter, setFilter] = useState("Mest bestilt");
  // Antal og pris fra kurven til knappen "Se bestilling" i bunden.
  const { count, total } = useCart();
  // Hvilke retter vises: "Mest bestilt" bruger featured-feltet, ellers filtreres på kategori.
  // betingelse ? A : B = hvis betingelsen er sand, brug A, ellers B.
  // "Alle" viser alt; ellers kun retter, hvor kategorien er lig det valgte filter.
  const visibleProducts = filter === "Mest bestilt"
    ? catalog.filter((product) => product.featured)
    : catalog.filter((product) => filter === "Alle" || product.category === filter);

  return (
    <>
      {/* Filterknapperne: én <button> for hvert filter i listen.
          onClick: gem det filter, man trykkede på → React tegner listen igen med de nye retter.
          aria-pressed fortæller skærmlæsere, hvilket filter der er valgt (true på det valgte). */}
      <div className={styles.filters} role="group" aria-label="Filtrér menuen">
        {filters.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={filter === option}
            onClick={() => setFilter(option)}
          >
            {option}
          </button>
        ))}
      </div>
      {/* Tom tilstand: forklar hvorfor der ikke er noget, i stedet for en blank flade.
          A && <B> = vis kun B, hvis A er sand. role="status" får skærmlæsere til at læse teksten op. */}
      {visibleProducts.length === 0 && (
        <p className={styles.empty} role="status">
          {catalog.length === 0 ? "Menuen er tom lige nu. Prøv igen om lidt." : "Der er ingen retter i denne kategori lige nu."}
        </p>
      )}
      {/* Listen af retter: ét kort (<li>) pr. ret. key={product.id} hjælper React med at holde styr på dem. */}
      <ul className={styles.products}>
        {visibleProducts.map((product) => (
          <li className={styles.card} key={product.id}>
            {/* Hele kortet er ét link til produktsiden, fx /menu/kebabmix.
                OPTIMERING: durummen går direkte til Durum Lab, hvor man vælger fyldet i 3D. */}
            <Link className={styles.cardLink} href={product.id === "durum-rulle" ? "/durum-lab" : `/menu/${product.id}`}>
              <div className={styles.productInfo}>
                <h2>{product.name}</h2>
                {/* Beskrivelsen vises kun, hvis retten har en (den kan være null i databasen). */}
                {product.description && <p>{product.description}</p>}
                <strong>{product.price} kr.</strong>
                {/* Mærket "Populær" kun på retter, hvor popular = true i Supabase. */}
                {product.popular && <span className={styles.badge}>Populær</span>}
              </div>
              <div className={styles.thumbnail}>
                {/* fill: billedet fylder sin boks. sizes="96px": hent en lille udgave, den vises kun 96px bred. */}
                {product.image && <Image src={product.image} alt="" fill sizes="96px" />}
                {/* "+" er kun pynt. aria-hidden skjuler det for skærmlæsere. */}
                <span className={styles.add} aria-hidden="true">+</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {/* Fast knap i bunden med antal og pris fra kurven. aria-live læser ændringer højt.
          To CSS-klasser på én gang: `${a} ${b}` sætter dem sammen med mellemrum. */}
      <Link href="/kurv" className={`${styles.cartSummary} ${styles.menuCartSummary}`}>
        <span aria-live="polite">Se bestilling · {count}</span><span>{total} kr.</span>
      </Link>
    </>
  );
}
