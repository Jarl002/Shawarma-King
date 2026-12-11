/*
 * DATAKILDEN – henter menuen og pausekontakten fra Supabase
 * Hvad: de eneste funktioner i appen, der taler med databasen.
 * Hvor i flowet: menu, produktside, kurv ("Passer godt til"), kasse og Durum Lab.
 * Vigtigt at vide (sikkerhed):
 * - Filen kører KUN på serveren (den importeres kun fra server-komponenter).
 * - Nøglerne hedder SUPABASE_URL og SUPABASE_PUBLISHABLE_KEY UDEN "NEXT_PUBLIC_" foran.
 *   Derfor kommer de aldrig med i den JavaScript, browseren får.
 * - Vi bruger Supabase' REST API (PostgREST) med almindelig fetch i stedet for supabase-js.
 * - Row Level Security i databasen tillader kun læsning (se supabase/schema.sql).
 * Vigtigt at vide (performance):
 * - "use cache" + cacheLife gemmer svaret, så vi ikke spørger databasen ved hvert besøg.
 */

// cacheLife: Next.js-funktion, der bestemmer, hvor længe et cachet svar må genbruges.
import { cacheLife } from "next/cache";

// TYPE: én række fra tabellen "products". TypeScript-typen sikrer, at resten af koden bruger felterne rigtigt.
// "string | null" betyder: enten tekst eller ingenting (kolonnen må være tom i databasen).
export type Product = {
  id: string; // fx "durum-rulle" – bruges også i adressen /menu/durum-rulle
  name: string;
  description: string | null;
  price: number; // hele kroner
  category: string;
  image: string | null;
  banner: string | null; // bredt foto til produktsiden; ellers bruges image
  featured: boolean; // vises under "Mest bestilt"
  popular: boolean; // får mærket "Populær"
  customizable: boolean; // hovedretter med protein og fyld
};

// getCatalog(): henter hele menuen. "async" betyder, at den venter på netværket (await) undervejs.
// Promise<Product[]> = den giver, når den er færdig, en liste af produkter.
export async function getCatalog(): Promise<Product[]> {
  // "use cache": Next.js gemmer det, funktionen returnerer, og genbruger det næste gang.
  "use cache";
  // Menuen ændrer sig sjældent, så svaret gemmes i et par minutter i stedet for at hentes hver gang.
  cacheLife("minutes");

  // process.env: miljøvariabler. Lokalt kommer de fra .env.local, på Vercel fra projektets indstillinger.
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  // Mangler en af dem, stopper vi med en forklarende fejl i stedet for et mærkeligt netværksfejl.
  if (!url || !key) {
    throw new Error("Supabase is not configured: set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env.local");
  }

  // fetch(): spørger Supabase over internettet. await = vent på svaret.
  // GET /rest/v1/products, sorteret efter kolonnen sort_order.
  // select=* så vi kan tilføje kolonner (som banner) i Supabase uden at ældre versioner går i stykker.
  // headers: nøglen sendes med, så Supabase ved, hvem der spørger.
  const response = await fetch(`${url}/rest/v1/products?select=*&order=sort_order`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  // response.ok er true ved svar 200–299. Fejler kaldet, kaster vi en fejl.
  // Den fanges af MenuErrorBoundary, som viser "Prøv igen".
  if (!response.ok) {
    throw new Error(`Could not load the menu from Supabase (HTTP ${response.status})`);
  }
  // response.json(): laver svaret (tekst) om til en JavaScript-liste.
  // Typen siger: som Product, men banner må mangle (Omit fjerner feltet, ? gør det valgfrit).
  const rows: (Omit<Product, "banner"> & { banner?: string | null })[] = await response.json();
  // map(): laver hver række om til et Product-objekt.
  // Vi plukker kun de felter, vi bruger, og giver banner en standardværdi, hvis kolonnen mangler.
  // banner ?? null = brug banner, men hvis den er undefined/null, så brug null.
  return rows.map(({ id, name, description, price, category, image, banner, featured, popular, customizable }) => ({
    id, name, description, price, category, image, banner: banner ?? null, featured, popular, customizable,
  }));
}

// getProduct(): finder ét produkt ud fra id. Bruger den cachede menu, så den koster ikke et ekstra kald.
// find() returnerer det første produkt med samme id, eller undefined hvis det ikke findes (→ 404).
export async function getProduct(id: string) {
  const catalog = await getCatalog();
  return catalog.find((product) => product.id === id);
}

// isOrderingPaused(): er restauranten sat på pause? Svarer true eller false.
// 09 Travlt / Pause: restauranten kan stoppe nye bestillinger ved at sætte paused = true i Supabase.
// Kan status ikke læses (fx hvis tabellen mangler), forbliver bestilling åben – hellere åben end lukket ved en fejl.
export async function isOrderingPaused(): Promise<boolean> {
  "use cache";
  // Kun et par sekunders cache, så en pause slår igennem næsten med det samme.
  cacheLife("seconds");

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return false;

  // try/catch: hvis noget i try-blokken fejler (fx ingen internet), hopper koden til catch
  // i stedet for at crashe. Her betyder alle fejl "ikke på pause".
  try {
    // Henter kun kolonnen paused fra rækken med id = 1 (eq.1 betyder "lig med 1").
    const response = await fetch(`${url}/rest/v1/restaurant_status?select=paused&id=eq.1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!response.ok) return false;
    const rows: { paused: boolean }[] = await response.json();
    // rows[0]?.paused: tag paused fra første række. ?. betyder "hvis rækken findes".
    // ?? false: findes den ikke, svar false.
    return rows[0]?.paused ?? false;
  } catch {
    return false;
  }
}
