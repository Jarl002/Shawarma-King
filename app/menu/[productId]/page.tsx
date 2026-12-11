/*
 * 02 VÆLG DIN MAD – produktsiden, fx /menu/durum-rulle
 * Hvad: viser én ret med billede og formularen til protein, fyld, tilvalg og antal.
 * Sådan virker det:
 * - Mappen hedder [productId] med firkantede klammer = en DYNAMISK rute. Alt efter /menu/ bliver
 *   til params.productId, fx "durum-rulle", som vi slår op i menuen fra Supabase.
 * - generateStaticParams: bygger alle produktsider på forhånd ved deploy, så de åbner med det samme.
 * - params læses inde i <Suspense> (ProductName, ProductDetails). Det kræver Next.js 16 med
 *   cacheComponents, fordi params først kendes, når siden bliver efterspurgt.
 * - Selve formularen er en klient-komponent (product-form.tsx), fordi den har klik og state.
 */
import Link from "next/link";
import Image from "next/image";
// notFound(): stopper siden og viser Next.js' 404-side.
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCatalog } from "../data";
import MenuErrorBoundary from "../menu-error-boundary";
// To CSS-filer: menuStyles genbruger menuens klasser (skærm, studienote, skeleton), styles er produktsidens egne.
import menuStyles from "../menu.module.css";
import ProductForm from "./product-form";
import styles from "./product.module.css";

// Params: TypeScript-typen for adressens parametre på denne side. PageProps er en type, Next.js laver for os.
type Params = PageProps<"/menu/[productId]">["params"];

// generateStaticParams: fortæller Next.js hvilke produktsider der findes, så de kan bygges på forhånd.
// Returnerer en liste som [{ productId: "durum-rulle" }, { productId: "kebabmix" }, ...] – én pr. ret.
export async function generateStaticParams() {
  const catalog = await getCatalog();
  return catalog.map(({ id }) => ({ productId: id }));
}

// ProductPage: selve siden. Next.js giver den params (adressens dele).
// Topbar og ramme vises med det samme; navn og detaljer hentes inde i Suspense.
export default function ProductPage({ params }: PageProps<"/menu/[productId]">) {
  return (
    <div className={menuStyles.screen}>
      <p className={menuStyles.menuNotice}>
        <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
      </p>
      <header className={styles.topbar}>
        {/* Tilbage-pil. aria-label: pilen alene siger ikke noget til en skærmlæser */}
        <Link className={styles.back} href="/menu" aria-label="Tilbage til menuen">
          ←
        </Link>
        {/* Rettens navn. fallback={null}: vis ingenting, mens det hentes. */}
        <Suspense fallback={null}>
          <ProductName params={params} />
        </Suspense>
      </header>
      <main className={styles.content}>
        {/* Fejl → "Retten kunne ikke hentes". Loading → en grå boks i bannerets størrelse. */}
        <MenuErrorBoundary title="Retten kunne ikke hentes">
          <Suspense fallback={<div className={`${styles.banner} ${menuStyles.skeleton}`} aria-busy="true" aria-label="Henter retten" />}>
            <ProductDetails params={params} />
          </Suspense>
        </MenuErrorBoundary>
      </main>
    </div>
  );
}

// findProduct(): finder retten ud fra adressen.
// await params giver fx { productId: "durum-rulle" }. Derefter søges menuen igennem med find().
// Menuen er cachet (data.ts), så to opslag koster ikke ekstra kald.
async function findProduct(params: Params) {
  const { productId } = await params;
  const catalog = await getCatalog();
  return { catalog, product: catalog.find(({ id }) => id === productId) };
}

// ProductName: rettens navn i topbaren. Findes retten ikke, vises ingenting (null).
async function ProductName({ params }: { params: Params }) {
  const { product } = await findProduct(params);
  return product ? <p className={styles.topTitle}>{product.name}</p> : null;
}

// ProductDetails: billede + formular.
async function ProductDetails({ params }: { params: Params }) {
  const { catalog, product } = await findProduct(params);
  // Findes retten ikke (fx /menu/findes-ikke), vises Next.js' 404-side.
  if (!product) notFound();
  // Alle drikkevarer fra menuen. Bruges til "Vælg sodavand", når pommes og sodavand slås til.
  const drinks = catalog.filter(({ category }) => category === "Drikkevarer");
  // Bredt banner-foto hvis det findes, ellers det almindelige produktbillede.
  const photo = product.banner ?? product.image;

  return (
    <>
      {/* photo ? (billede) : (tom boks) = har retten et billede, vis det, ellers en tom boks i samme størrelse. */}
      {photo ? (
        // preload: billedet er det største på siden (LCP), så det hentes med høj prioritet
        <Image
          src={photo}
          alt=""
          width={700}
          height={256}
          sizes="(max-width: 460px) calc(100vw - 40px), 420px"
          className={styles.banner}
          preload
        />
      ) : (
        <div className={styles.banner} />
      )}
      {/* Formularen (klient-komponent) får retten og drikkevarerne som props. */}
      <ProductForm product={product} drinks={drinks} />
    </>
  );
}
